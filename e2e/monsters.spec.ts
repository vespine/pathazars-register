// Phineas's catalogue: the sign on the home page, the board below his office, and both sides of a page, on screen and paper.
import { expect, test, type Page } from '@playwright/test';
import { expectToFit, offlineReady } from './helpers';

const AT = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const monster = (id: string, name: string, change: object = {}) => ({
  schemaVersion: 1, id: `mon-${id}`, ...AT, name, look: '', pitch: '', secret: { truth: '', tell: '', wants: '' }, size: 'Small', type: 'Ooze',
  danger: '0', nudges: { tough: 0, hits: 0, armor: 0 }, own: {}, speeds: { walk: 30 },
  shrugsOff: { resists: [], immune: [], hates: [], conditions: [] }, skills: [], senses: '', languages: '',
  traits: [], actions: [], bonusActions: [], reactions: [], ...change,
});
const SECRET = { truth: 'It is held together by string.', tell: 'It rattles.', wants: 'Its left foot.' };
const soggyBottom = monster('soggy', 'Soggy Bottom');
const clatterjaw = monster('clatter', 'Clatterjaw', {
  look: 'All teeth and no lunch.', pitch: 'One careful owner. Buyer collects.', secret: SECRET, size: 'Large', type: 'Undead', danger: '5',
  speeds: { walk: 20, swim: 40 }, shrugsOff: { resists: ['Piercing'], immune: ['Poison'], hates: ['Bludgeoning'], conditions: ['Poisoned'] },
  skills: ['stealth', 'perception'], senses: 'Darkvision 60 ft.',
  traits: [{ id: 'a', name: 'Loose Bones', text: 'It fits through any gap that a cat fits through.' }],
  actions: [{ id: 'b', name: 'Bite', text: '', attack: { kind: 'melee', damageType: 'Piercing', share: 'usual', reach: 5 } }],
});
const misterLid = monster('lid', 'Mister Lid', { type: 'Construct', danger: '2', look: 'A handsome old chest.', secret: { ...SECRET, truth: 'It is no chest.' } });

const TEXT = 'It does a great many things, one after another, and each of them takes some explaining to anybody who has not seen it before. ';
const crowded = {
  ...clatterjaw, id: 'mon-crowded',
  traits: Array.from({ length: 8 }, (_, i) => ({ id: `t${i}`, name: `Trait number ${i + 1}`, text: TEXT.repeat(2) + `End of trait ${i + 1}.` })),
  actions: Array.from({ length: 10 }, (_, i) => ({
    id: `x${i}`, name: `Action number ${i + 1}`, text: TEXT.repeat(4) + `End of action ${i + 1}.`,
    ...(i % 2 ? { attack: { kind: i % 4 === 1 ? 'melee' : 'area', damageType: 'Fire', share: 'usual' } } : {}),
  })),
};
const WIDE = 'W'.repeat(200);
const wide = { ...clatterjaw, id: 'mon-wide', name: WIDE, look: WIDE, pitch: WIDE, secret: { truth: WIDE, tell: WIDE, wants: WIDE }, senses: WIDE, languages: WIDE,
  traits: [{ id: 'a', name: WIDE, text: WIDE }] };

const character = {
  schemaVersion: 1, id: 'a', edition: '5.5e', name: 'Thora', level: 5, speciesId: 'dwarf', classId: 'barbarian', backgroundId: 'soldier',
  baseScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, choices: {}, armorId: null, shield: false,
  trackersUsed: {}, currentHp: null, overrides: {}, ...AT,
};

/** Puts these on the device, and opens the app at this address. */
async function stock(page: Page, hash: string, monsters: { id: string }[], characters: { id: string }[] = []) {
  await page.goto('');
  await page.getByRole('heading', { name: 'The roll' }).waitFor({ state: 'attached' });
  await page.evaluate(async ({ monsters, characters }) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pathazar');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction(['characters', 'meta'], 'readwrite');
    for (const c of characters) transaction.objectStore('characters').put(c);
    for (const m of monsters) transaction.objectStore('meta').put(m, `monster:${m.id}`);
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
  }, { monsters, characters });
  await page.goto(hash);
  await page.reload();
}
const openPage = async (page: Page, m: { id: string; look: string }) => {
  await stock(page, `#/m/${m.id}`, [m]);
  await side(page, 'For everyone').waitFor();
};

const side = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const DM = 'For the Dungeon Master';
const pagesOf = async (page: Page) =>
  (await page.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g)!.length;

/** The words on the page that are hard to read: less than 4.5 to 1 against the darkest or lightest colour behind them. */
const faint = (page: Page) =>
  page.evaluate(() => {
    const context = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!;
    const rgba = (colour: string) => {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    };
    const light = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const behind = (el: Element | null): number[][] => {
      for (; el; el = el.parentElement) {
        const { backgroundColor, backgroundImage } = getComputedStyle(el);
        // Thin glows and grain are left out: what is under them is what counts.
        const solid = [backgroundColor, ...(backgroundImage.match(/rgba?\([^)]*\)/g) ?? [])].map(rgba).filter((c) => c[3] === 255);
        if (solid.length) return solid;
      }
      return [[255, 255, 255]];
    };
    return [...document.querySelectorAll('main *')]
      .filter((el) => el.checkVisibility() && !el.closest('svg, .visually-hidden') && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
      .flatMap((el) => {
        const ink = light(rgba(getComputedStyle(el).color));
        const least = Math.min(...behind(el).map(light).map((back) => (Math.max(ink, back) + 0.05) / (Math.min(ink, back) + 0.05)));
        return least < 4.5 ? [`${el.outerHTML.slice(0, 100)} ${least.toFixed(2)}`] : [];
      });
  });

for (const [width, height] of [[360, 740], [800, 1280], [1280, 800]] as const) {
  test.describe(`at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

    test('the sign is on the home page, soon found, and opens the catalogue', async ({ page }) => {
      await stock(page, '', [], [character]);
      const sign = page.getByRole('link', { name: /Phineas's Monster Catalogue/ });
      const box = (await sign.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(2 * height);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await expectToFit(page, 'home');
      expect(await faint(page)).toEqual([]);
      await sign.tap();
      await expect(page.getByRole('heading', { name: "Phineas's Monster Catalogue" })).toBeFocused();
      await expect(page.getByText('Nothing in stock. Phineas blames the weather.')).toBeVisible();
      await expectToFit(page, 'nothing in stock');
      expect(await faint(page)).toEqual([]);
    });

    test('the catalogue fits, with a few and with forty', async ({ page }) => {
      const four = [clatterjaw, soggyBottom, misterLid, wide];
      const forty = [...four, ...Array.from({ length: 36 }, (_, i) => ({ ...four[i % 4]!, id: `mon-${i}` }))];
      for (const all of [[clatterjaw], four, forty]) {
        await stock(page, '#/monsters', all);
        await expect(page.getByRole('listitem')).toHaveCount(all.length);
        await expectToFit(page, `${all.length}`);
        expect(await faint(page)).toEqual([]);
        // No word on a card is over another, nor under the dots.
        const crossed = await page.getByRole('listitem').evaluateAll((cards) =>
          cards.flatMap((card) => {
            const boxes = [...card.querySelectorAll('h3, .facts, .danger-words span, button')].map((el) => el.getBoundingClientRect());
            const hits = boxes.some((a, i) => boxes.slice(i + 1).some((b) =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3));
            return hits ? [card.textContent!.slice(0, 40)] : [];
          }));
        expect(crossed).toEqual([]);
      }
    });

    test('both sides of a page fit and can be read, however little or much is on it', async ({ page }) => {
      for (const m of [soggyBottom, clatterjaw, crowded, wide]) {
        await openPage(page, m);
        await expectToFit(page, `${m.id} for everyone`);
        expect(await faint(page), m.id).toEqual([]);
        await side(page, DM).tap();
        await expect(page.locator('.stat-block')).toBeVisible();
        await expectToFit(page, `${m.id} for the Dungeon Master`);
        expect(await faint(page), m.id).toEqual([]);
      }
    });
  });
}

test('the secret and the numbers are nowhere on the side for everyone, also after the other side and a reload', async ({ page }) => {
  await openPage(page, clatterjaw);
  const expectNone = async () => {
    const html = await page.content();
    for (const words of [...Object.values(SECRET), 'Loose Bones', 'Darkvision', 'Stealth', 'Bite']) expect(html).not.toContain(words);
    expect(await page.locator('main').evaluate((main) => main.textContent)).not.toMatch(/\d/);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.print-poster')).toBeVisible();
    expect(await page.locator('main').evaluate((main) => (main as HTMLElement).innerText)).not.toMatch(/\d|string|rattles|foot/);
    await page.emulateMedia({ media: null });
  };
  await expectNone();
  await side(page, DM).click();
  await expect(page.locator('.stat-block')).toContainText(SECRET.truth);
  await side(page, 'For everyone').click();
  await expectNone();
  await side(page, DM).click();
  await page.reload();
  await side(page, DM).waitFor();
  await expectNone();
  await page.getByRole('link', { name: 'Back to the catalogue' }).click();
  await page.getByRole('listitem').waitFor();
  const html = await page.content();
  for (const words of Object.values(SECRET)) expect(html).not.toContain(words);
});

test('by keyboard: the sign, a page, its other side, and the box of a card', async ({ page }) => {
  await stock(page, '#/monsters', [clatterjaw]);
  const more = page.getByRole('button', { name: 'More for Clatterjaw' });
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await page.getByRole('link', { name: 'Open Clatterjaw' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Clatterjaw' })).toBeFocused();
  await side(page, DM).focus();
  expect(await side(page, DM).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
  await page.keyboard.press('Space');
  await expect(page.locator('.stat-block')).toBeVisible();
  await expect(side(page, DM)).toBeFocused();
});

test('his picture keeps its place while it loads, and is there offline', async ({ page, context }) => {
  await page.goto('#/monsters');
  await offlineReady(page);
  await context.setOffline(true);
  await page.reload();
  const picture = page.locator('.booth-picture > img');
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const { height } = (await picture.boundingBox())!;
  // As it is before a byte of it has come.
  await picture.evaluate((img: HTMLImageElement) => img.removeAttribute('src'));
  expect(Math.abs((await picture.boundingBox())!.height - height)).toBeLessThan(1);
});

test('the poster is one page, whatever is on it, with all of its words and a picture that can be seen', async ({ page }) => {
  await page.setViewportSize({ width: 703, height: 1032 });
  const chatty = { ...clatterjaw, id: 'mon-chatty', look: 'All teeth and no lunch. '.repeat(35), pitch: 'One careful owner. '.repeat(20) };
  for (const m of [soggyBottom, clatterjaw, misterLid, chatty, wide]) {
    await openPage(page, m);
    expect(await pagesOf(page), m.id).toBe(1);
    await page.emulateMedia({ media: 'print' });
    const poster = await page.locator('.print-poster').evaluate((el) => {
      const inside = el.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el).paddingBottom);
      return {
        over: [...el.children].filter((c) => c.getBoundingClientRect().bottom > inside + 1 || c.scrollWidth > c.clientWidth + 1).map((c) => c.className),
        picture: el.querySelector('.print-picture')!.getBoundingClientRect().height,
      };
    });
    expect(poster.over, m.id).toEqual([]);
    // Four centimetres and more.
    expect(poster.picture, m.id).toBeGreaterThan(150);
    await page.emulateMedia({ media: null });
  }
});

test('a poster with far too much on it goes on to the next page', async ({ page }) => {
  await openPage(page, { ...clatterjaw, look: 'It goes on and on. '.repeat(1000).trim() });
  expect(await pagesOf(page)).toBeGreaterThan(1);
});

test('the other side takes the pages it needs, and nothing is lost or split', async ({ page }) => {
  await openPage(page, soggyBottom);
  await side(page, DM).click();
  expect(await pagesOf(page)).toBe(1);

  await openPage(page, crowded);
  await side(page, DM).click();
  const pages = await pagesOf(page);
  expect(pages).toBeGreaterThan(1);
  expect(pages).toBeLessThanOrEqual(4);
  await page.emulateMedia({ media: 'print' });
  const paper = page.locator('.print-block');
  for (let i = 1; i <= 8; i++) await expect(paper).toContainText(`End of trait ${i}.`);
  for (let i = 1; i <= 10; i++) await expect(paper).toContainText(`End of action ${i}.`);
  await expect(paper).toContainText('This work includes material');
  // Whole on its page, and nothing cut off at the side.
  const parts = await paper.locator('.block-part, .block-numbers, .scores, .block-facts, .secret div').evaluateAll((all) =>
    all.filter((el) => getComputedStyle(el).breakInside !== 'avoid' || el.scrollWidth > el.clientWidth + 1).length);
  expect(parts).toBe(0);
});
