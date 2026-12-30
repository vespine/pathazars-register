// The home page: the booth, the posters and what is behind ⋯, by touch.
import { expect, test, type Page } from '@playwright/test';
import { clearDatabase, expectToFit, load, offlineReady } from './helpers';

const DATES = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const character = (id: string, name: string, change: object = {}) => ({
  schemaVersion: 1, id, edition: '5.5e', name, level: 5, speciesId: 'dwarf', classId: 'barbarian', backgroundId: 'soldier',
  baseScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, choices: {}, armorId: null, shield: false,
  trackersUsed: {}, currentHp: null, overrides: {}, ...DATES, ...change,
});

/** A picture of one colour, drawn by the browser. */
const drawing = async (page: Page, colour: string, type = 'image/png') =>
  Buffer.from(
    await page.evaluate(({ colour, type }) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 600, height: 750 });
      const context = canvas.getContext('2d')!;
      context.fillStyle = colour;
      context.fillRect(0, 0, 600, 750);
      return canvas.toDataURL(type).split(',')[1]!;
    }, { colour, type }),
    'base64',
  );

/** Puts these on the device, all with the same picture if there is one, and opens the page afresh. */
async function stock(page: Page, characters: { id: string }[], picture?: Buffer) {
  await page.goto('');
  await page.getByRole('heading', { name: 'The roll' }).waitFor();
  await page.evaluate(async ({ characters, picture }) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pathazar');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction(['characters', 'meta'], 'readwrite');
    for (const c of characters) {
      transaction.objectStore('characters').put(c);
      const jpeg = picture && Uint8Array.from(atob(picture), (byte) => byte.charCodeAt(0));
      if (jpeg) transaction.objectStore('meta').put({ updatedAt: '2026-01-01T00:00:00.000Z', jpeg }, `picture:${c.id}`);
    }
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  }, { characters, picture: picture?.toString('base64') });
  await page.reload();
  await page.getByRole('listitem').first().waitFor();
}

const more = (page: Page, name: string) => page.getByRole('button', { name: `More for ${name}`, exact: true });
const inBox = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true });
const pictureOf = (page: Page, name: string) => page.getByRole('img', { name: `${name}'s picture`, exact: true });
const onBooth = (page: Page) => page.locator('.sheet-pinned img');
/** The shape of the booth's picture, its width over its height, once it is there. */
async function boothLoaded(page: Page): Promise<number> {
  const shape = () => page.locator('.booth-picture > img').evaluate((img: HTMLImageElement) => img.naturalWidth / img.naturalHeight || 0);
  await expect.poll(shape).toBeGreaterThan(1);
  return shape();
}
/** Whether the browser has the image, and could read it. */
const loaded = (page: Page, name: string) =>
  expect.poll(() => pictureOf(page, name).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(600);

/** Red, green and blue, from 0 to 255, in the middle of the picture on the poster. */
const colourOf = (page: Page, name: string) =>
  pictureOf(page, name).evaluate((img: HTMLImageElement) => {
    const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!;
    context.drawImage(img, 300, 375, 1, 1, 0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => Math.round(n / 64) * 64);
  });

for (const [width, height] of [[360, 740], [800, 1280], [1280, 800]] as const) {
  test.describe(`at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

    test('a picture is added, kept offline, copied, taken off, backed up and brought back', async ({ page, context }, info) => {
      await stock(page, [character('a', 'Thora')]);
      await offlineReady(page);
      const red = await drawing(page, 'rgb(255, 0, 0)');

      await more(page, 'Thora').tap();
      const chooser = page.waitForEvent('filechooser');
      await inBox(page, 'Add a picture').tap();
      await (await chooser).setFiles({ name: 'red.png', mimeType: 'image/png', buffer: red });
      await inBox(page, 'Pin it up').tap();
      await loaded(page, 'Thora');
      await expect(onBooth(page)).toHaveCount(1);
      await expect(more(page, 'Thora')).toBeFocused();

      await context.setOffline(true);
      await page.reload();
      await loaded(page, 'Thora');
      expect(await colourOf(page, 'Thora')).toEqual([256, 0, 0]);
      await boothLoaded(page);

      await more(page, 'Thora').tap();
      await inBox(page, 'Duplicate').tap();
      await loaded(page, 'Thora (copy)');
      await expect(page.getByRole('link', { name: 'Open Thora (copy)' })).toBeFocused();
      await expect(onBooth(page)).toHaveCount(2);

      await more(page, 'Thora').tap();
      await inBox(page, 'Take the picture off').tap();
      await expect(pictureOf(page, 'Thora')).toHaveCount(0);
      await expect(page.getByRole('listitem', { name: 'Thora', exact: true }).locator('.shadow')).toBeVisible();
      await expect(onBooth(page)).toHaveCount(1);
      await expect(more(page, 'Thora')).toBeFocused();

      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).tap();
      const file = info.outputPath('copy.pathazar.json');
      await (await download).saveAs(file);
      await clearDatabase(page);
      await page.reload();
      await expect(page.getByText('No names in the register yet.')).toBeVisible();
      await load(page, file);
      await expect(page.getByRole('status')).toHaveText('2 characters and 1 picture loaded.');
      await loaded(page, 'Thora (copy)');
      expect(await colourOf(page, 'Thora (copy)')).toEqual([256, 0, 0]);
      await expect(pictureOf(page, 'Thora')).toHaveCount(0);
    });

    test('the first posters show without scrolling, and nothing is off the side or too small to touch', async ({ page }) => {
      const long = 'W'.repeat(200);
      const picture = await (await page.goto(''), drawing(page, 'blue', 'image/jpeg'));
      await stock(page, [
        character('a', 'Thora'), character('b', long, { updatedAt: '2025-01-04T00:00:00.000Z' }),
        character('c', '', { speciesId: null, classId: null, updatedAt: '2025-01-03T00:00:00.000Z' }),
        character('d', 'Bram', { classId: 'cleric', speciesId: 'hb-gone', updatedAt: '2025-01-02T00:00:00.000Z' }),
      ], picture);
      for (const font of ['', '.home { font-family: "DejaVu Sans Mono", monospace !important; letter-spacing: 0.05em }']) {
        if (font) await page.addStyleTag({ content: font });
        await expectToFit(page, font);
        const posters = await page.getByRole('listitem').evaluateAll((all) =>
          all.map((li) => {
            const box = (el: Element) => el.getBoundingClientRect();
            const words = [...li.querySelectorAll('h3, p')];
            const dots = box(li.querySelector('button')!);
            // Where the letters are, not the space kept for them.
            const letters = words.flatMap((el) => {
              const range = document.createRange();
              range.selectNodeContents(el);
              const { bottom } = box(el);
              return [...range.getClientRects()].filter((r) => r.top < bottom - 1);
            });
            return {
              top: Math.round(box(li).top),
              inside: words.every((el) => box(el).left >= box(li).left && box(el).right <= box(li).right && box(el).bottom <= box(li).bottom),
              under: letters.some((r) => r.right > dots.left && r.bottom > dots.top && r.top < dots.bottom),
              dots: Math.min(dots.width, dots.height) >= 44,
              link: box(li.querySelector('a')!).width === box(li).width,
              frame: Math.round((100 * box(li.querySelector('.frame')!).width) / box(li.querySelector('.frame')!).height),
              lines: Math.round(box(li.querySelector('h3')!).height / parseFloat(getComputedStyle(li.querySelector('h3')!).lineHeight)),
            };
          }),
        );
        for (const poster of posters) expect(poster).toMatchObject({ inside: true, under: false, dots: true, link: true, frame: 80 });
        expect(Math.max(...posters.map(({ lines }) => lines))).toBe(2);
        // Two side by side on a phone, with the empty place first, and at least three on a tablet.
        const { y } = (await page.getByRole('button', { name: /^Sign the register/ }).boundingBox())!;
        expect(posters.filter(({ top }) => Math.abs(top - y) < 3).length + 1).toBeGreaterThanOrEqual(width === 360 ? 2 : 3);
        if (width === 360) expect(posters.filter(({ top }) => Math.abs(top - y) < 3)).toHaveLength(1);
      }
      await page.reload();
      await expect(page.getByRole('heading', { name: 'Thora' })).toBeInViewport({ ratio: 1 });
      await expect(more(page, 'Thora')).toBeInViewport({ ratio: 1 });
      const booth = (await page.locator('.booth-picture').boundingBox())!;
      expect(booth.width / booth.height).toBeCloseTo(await boothLoaded(page), 1);
      expect(booth.height).toBeLessThanOrEqual(height * (width > height ? 0.38 : 0.55) + 1);
      expect(booth.x * 2 + booth.width).toBeCloseTo(width, 0);

      // A tap anywhere on the poster opens it, and one on ⋯ doesn't.
      await more(page, 'Bram').tap();
      const box = (await page.getByRole('dialog').boundingBox())!;
      expect(box.y * 2 + box.height).toBeCloseTo(height, -1);
      await page.keyboard.press('Escape');
      await expect(more(page, 'Bram')).toBeFocused();
      await page.getByRole('heading', { name: 'Thora' }).tap({ force: true });
      await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Thora');
    });

    test('what came of a backup is seen from the bottom of the page', async ({ page }) => {
      await stock(page, Array.from({ length: 12 }, (_, i) => character(`n${i}`, `N${i}`)));
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).tap();
      await download;
      const done = page.locator('.done');
      await expect(done).not.toBeEmpty();
      await expect(done).toBeInViewport({ ratio: 1 });
    });

    test('forty characters with pictures open in under a second', async ({ page }) => {
      const picture = await (await page.goto(''), drawing(page, 'green', 'image/jpeg'));
      await stock(page, Array.from({ length: 40 }, (_, i) => character(`n${i}`, `N${i}`)), picture);
      await page.reload();
      const took = await page.evaluate(async () => {
        const ready = () =>
          document.querySelectorAll('.poster').length === 40 &&
          document.querySelector<HTMLImageElement>('.poster img')?.naturalWidth === 600;
        while (!ready()) await new Promise(requestAnimationFrame);
        return performance.now();
      });
      expect(took).toBeLessThan(1000);
      await expect(onBooth(page)).toHaveCount(6);
      await expectToFit(page, 'forty');
    });
  });
}

test('the keeping of its place means that the booth never moves the posters as it loads', async ({ page }) => {
  await page.route('**/*.webp', () => {}); // never comes
  await page.goto('', { waitUntil: 'commit' });
  const sign = page.getByRole('button', { name: /^Sign the register/ });
  await expect(sign).toBeVisible();
  const without = await sign.boundingBox();
  await page.unroute('**/*.webp');
  await page.reload();
  await boothLoaded(page);
  expect(await sign.boundingBox()).toEqual(without);
});

test('the posters are straight for those who ask for less motion or more contrast', async ({ page }) => {
  await stock(page, [character('a', 'Thora')]);
  const tilt = () => page.getByRole('listitem').evaluate((li) => getComputedStyle(li).rotate);
  expect(await tilt()).not.toBe('none');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await tilt()).toBe('none');
  await page.emulateMedia({ reducedMotion: null, contrast: 'more' });
  expect(await tilt()).toBe('none');
});
