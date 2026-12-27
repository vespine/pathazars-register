import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { build, preview, type PreviewServer } from 'vite';
import { finishCharacter, signTheRegister } from './helpers';

/** Resolves once every file is on the device. */
const offlineReady = (page: Page) => page.evaluate(async () => void (await navigator.serviceWorker.ready));

test('after one visit everything works offline, and nothing goes to another site', async ({ page, context }) => {
  const requested: string[] = [];
  context.on('request', (request) => requested.push(request.url()));
  let loads = 0;
  page.on('load', () => loads++);

  await page.goto('');
  await offlineReady(page);
  await context.setOffline(true);
  await signTheRegister(page);
  await page.getByLabel('Name').fill('Thora');
  await page.getByLabel('Species').selectOption('dwarf');
  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('Thora');
  await expect(page.getByLabel('Species')).toHaveValue('dwarf');
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await expect(page.getByRole('listitem', { name: 'Thora' })).toBeVisible();

  // The three above, so the first install never reloaded the page or offered an update.
  expect(loads).toBe(3);
  await expect(page.getByText('A new version is ready')).toHaveCount(0);
  const { origin } = new URL(page.url());
  const elsewhere = requested.filter((url) => !url.startsWith('blob:') && new URL(url).origin !== origin);
  expect(elsewhere).toEqual([]);
});

test('every built file is kept for offline use', async ({ page }) => {
  await page.goto('');
  await offlineReady(page);
  const kept = await page.evaluate(async () => {
    const caches_ = await Promise.all((await caches.keys()).map((name) => caches.open(name)));
    const requests = (await Promise.all(caches_.map((cache) => cache.keys()))).flat();
    return requests.map((request) => new URL(request.url).pathname);
  });
  const built = readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join('/', entry.parentPath, entry.name).replace(/^\/dist/, '/pathazars-register'))
    // The browser keeps the worker itself.
    .filter((path) => !/\/(sw|workbox-[^/]+)\.js$/.test(path));
  expect(kept.sort()).toEqual(built.sort());
});

test('it can be installed', async ({ page, request }) => {
  await page.goto('');
  const href = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  const colour = (name: string) =>
    page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
  expect(manifest).toMatchObject({
    name: "Pathazar's Register of Adventurers",
    short_name: 'Pathazar',
    id: '/pathazars-register/',
    start_url: '/pathazars-register/',
    scope: '/pathazars-register/',
    display: 'standalone',
    lang: 'en-GB',
    background_color: await colour('--page'),
    theme_color: await colour('--accent'),
  });
  await expect(page.locator('meta[name=theme-color]')).toHaveAttribute('content', manifest.theme_color);

  const icons = manifest.icons as { src: string; sizes: string; purpose?: string }[];
  expect(icons.map((icon) => `${icon.sizes} ${icon.purpose ?? 'any'}`)).toEqual([
    '192x192 any',
    '512x512 any',
    '512x512 maskable',
  ]);
  for (const icon of icons) {
    const src = new URL(icon.src, new URL(href!, page.url())).href;
    const size = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return `${image.naturalWidth}x${image.naturalHeight}`;
    }, src);
    expect(size).toBe(icon.sizes);
  }
});

test.describe('a new version', () => {
  let folder: string;
  let server: PreviewServer;
  let home: string;

  // Its own copy of the site, so that a second version can be published there.
  test.beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), 'pathazar-'));
    cpSync('dist', folder, { recursive: true });
    server = await preview({
      logLevel: 'silent',
      build: { outDir: folder },
      preview: { port: 4174, strictPort: true },
    });
    home = server.resolvedUrls!.local[0]!;
  });
  test.afterEach(async () => {
    await server.close();
    rmSync(folder, { recursive: true });
  });

  /** Adds a species to the included content, as a release with something new in it does. */
  function withNewContent(code: string) {
    const list = 'species: [dragonborn, dwarf, elf]';
    if (!code.includes(list)) throw new Error('The species list has moved');
    return code.replace(list, "species: [dragonborn, dwarf, elf, { ...dwarf, id: 'newcomer', name: 'Newcomer' }]");
  }

  /** Builds the app again with a mark in it, over the version being served. */
  async function publishSecondVersion({ newContent = false } = {}) {
    // Playwright sets this to 'test', which would give a development build.
    process.env.NODE_ENV = 'production';
    await build({
      logLevel: 'silent',
      build: { outDir: folder, emptyOutDir: true },
      plugins: [
        {
          name: 'second-version',
          // Before Vite's own transforms, while the source is as written.
          enforce: 'pre',
          transform: (code, id) => {
            if (id.endsWith('/src/main.tsx')) return `${code}\nglobalThis.version = 2;`;
            return newContent && id.endsWith('/src/content/index.ts') ? withNewContent(code) : null;
          },
        },
      ],
    });
  }

  const version = (page: Page) => page.evaluate(() => (globalThis as { version?: number }).version ?? 1);
  /** As when he comes back to the app from another one. */
  const comeBack = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
  const prompt = (page: Page) => page.getByText('A new version is ready. Your characters and homebrew are kept.');
  const update = (page: Page) => page.getByRole('button', { name: 'Update', exact: true });

  async function startCharacter(page: Page) {
    await page.goto(home);
    await offlineReady(page);
    await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
    await page.getByLabel('Name').fill('Thora');
  }

  test('waits to be asked, then keeps the characters and the change just typed', async ({ page, context }) => {
    // The first visit, never reloaded: the page most likely to miss an update.
    await startCharacter(page);
    await publishSecondVersion();
    await expect(prompt(page)).toHaveCount(0);
    await comeBack(page);
    await expect(prompt(page)).toBeVisible();

    // Never on paper, on the sheet or on the roll.
    await page.emulateMedia({ media: 'print' });
    await expect(prompt(page)).toBeHidden();
    await page.getByRole('link', { name: 'Back to the roll', includeHidden: true }).evaluate((a) => (a as HTMLElement).click());
    await expect(page.getByRole('heading', { name: 'The roll' })).toBeVisible();
    await expect(prompt(page)).toBeHidden();
    await page.emulateMedia({ media: null });
    await expect(prompt(page)).toBeVisible();
    await page.getByRole('link', { name: 'Open' }).click();

    // A second window on the same character list must not be reloaded under him.
    const other = await context.newPage();
    await other.goto(home);
    await expect(prompt(other)).toBeVisible();

    expect(await version(page)).toBe(1);
    await page.getByLabel('Name').fill('Thora Stonehand');
    await update(page).click();
    await expect.poll(() => version(page)).toBe(2);
    await expect(page.getByLabel('Name')).toHaveValue('Thora Stonehand');
    await expect(prompt(page)).toHaveCount(0);

    expect(await version(other)).toBe(1);
    await update(other).click();
    await expect.poll(() => version(other)).toBe(2);
    await expect(other.getByRole('listitem', { name: 'Thora Stonehand' })).toBeVisible();

    await context.setOffline(true);
    await page.reload();
    expect(await version(page)).toBe(2);
    await expect(page.getByLabel('Name')).toHaveValue('Thora Stonehand');
  });

  /** Every character and homebrew item, as stored. */
  const stored = (page: Page) =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('pathazar');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const read = (store: string) =>
        new Promise<unknown[]>((resolve, reject) => {
          const request = db.transaction(store).objectStore(store).getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const all = { characters: await read('characters'), homebrew: await read('homebrew') };
      db.close();
      return all;
    });

  test('keeps his characters and homebrew exactly as they were, when it brings new content', async ({ page }) => {
    // Filling in every choice takes a while, and so does building the second version.
    test.slow();
    await page.goto(home);
    await offlineReady(page);
    await page.getByRole('link', { name: 'Homebrew' }).click();
    await page.getByRole('button', { name: 'Make a new species' }).click();
    await page.getByRole('region', { name: 'About the species' }).getByLabel('Name').fill('Turnipfolk');
    await page.getByRole('button', { name: 'Add a trait' }).click();
    await page.keyboard.type('Rooted');
    await page.getByRole('link', { name: 'Back to homebrew' }).click();
    await page.getByRole('link', { name: 'Back to the roll' }).click();
    await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
    await page.getByLabel('Name').fill('Bram');
    await page.getByLabel('Species').selectOption('Turnipfolk');
    await page.getByRole('link', { name: 'Back to the roll' }).click();

    // A finished character too, with a use spent.
    await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
    await finishCharacter(page, '5');
    await page.getByRole('group', { name: /Rages/ }).getByRole('checkbox').first().check();
    /** Every pick and number, as the paper copy lists them. */
    const paper = () => page.locator('.print-sheet').textContent();
    const sheetBefore = await paper();
    await page.waitForTimeout(600); // saved
    const before = await stored(page);
    expect([before.characters.length, before.homebrew.length]).toEqual([2, 1]);

    await publishSecondVersion({ newContent: true });
    await comeBack(page);
    await update(page).click();
    await expect.poll(() => version(page)).toBe(2);

    await expect(page.getByLabel('Name')).toHaveValue('Thora');
    await expect(page.getByLabel('Species')).toHaveValue('dwarf');
    // The new content did arrive.
    await expect(page.getByLabel('Species').locator('option', { hasText: 'Newcomer' })).toHaveCount(1);
    await expect(page.getByRole('group', { name: /Rages/ }).getByRole('checkbox').first()).toBeChecked();
    expect(await paper()).toBe(sheetBefore);
    expect(await stored(page)).toEqual(before);

    await page.getByRole('link', { name: 'Back to the roll' }).click();
    await page.getByRole('listitem', { name: 'Bram' }).getByRole('link', { name: 'Open' }).click();
    await expect(page.getByLabel('Name')).toHaveValue('Bram');
    await expect(page.getByLabel('Species')).toHaveValue(/^hb-/);
    await expect(page.locator('summary', { hasText: 'Rooted' })).toBeVisible();
    await page.getByRole('link', { name: 'Back to the roll' }).click();
    await page.getByRole('link', { name: 'Homebrew' }).click();
    await expect(page.getByRole('listitem', { name: 'Turnipfolk' })).toBeVisible();
    expect(await stored(page)).toEqual(before);
  });

  test('put off with Later, is offered again when the page is loaded again', async ({ page }) => {
    await startCharacter(page);
    await publishSecondVersion();
    await comeBack(page);
    await page.getByRole('button', { name: 'Later' }).click();
    await expect(prompt(page)).toHaveCount(0);
    await comeBack(page);
    await page.reload();
    await expect(prompt(page)).toBeVisible();
    expect(await version(page)).toBe(1);
  });

  test('is not loaded while a change cannot be saved', async ({ page }) => {
    await startCharacter(page);
    await publishSecondVersion();
    await comeBack(page);
    await expect(prompt(page)).toBeVisible();

    await page.evaluate(() => {
      const { put } = IDBObjectStore.prototype;
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('full', 'QuotaExceededError');
      };
      (globalThis as unknown as { mend(): void }).mend = () => void (IDBObjectStore.prototype.put = put);
    });
    await page.getByLabel('Name').fill('Thora Stonehand');
    await update(page).click();
    await expect(page.getByRole('alert')).toHaveText('Not saved. Keep the app open and post a copy (backup) now.');
    await expect(prompt(page)).toBeVisible();
    expect(await version(page)).toBe(1);
    await expect(page.getByLabel('Name')).toHaveValue('Thora Stonehand');

    // From another screen too, where the change is only held in memory.
    await page.getByRole('link', { name: 'Back to the roll' }).click();
    await update(page).click();
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(prompt(page)).toBeVisible();
    expect(await version(page)).toBe(1);

    await page.evaluate(() => (globalThis as unknown as { mend(): void }).mend());
    await update(page).click();
    await expect.poll(() => version(page)).toBe(2);
    await expect(page.getByRole('listitem', { name: 'Thora Stonehand' })).toBeVisible();
  });
});
