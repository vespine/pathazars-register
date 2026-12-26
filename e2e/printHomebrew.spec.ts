// Page 1 of the paper copy with homebrew that is far too long for it.
import { expect, test, type Page } from '@playwright/test';

/** A4 between its margins, in CSS pixels. */
const PRINTED_AREA = { width: 703, height: 1032 };
const ID = { species: 'hb-turnipfolk', background: 'hb-toll-keeper' };
const DATES = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };

const BARBARIAN = {
  'common:languages': ['dwarvish', 'giant'],
  'barbarian:skills': ['nature', 'survival'],
  'barbarian:equipment': ['a'],
  'barbarian:weapon-mastery': ['greataxe', 'handaxe', 'maul'],
  'barbarian:subclass': ['berserker'],
  'barbarian:primal-knowledge': ['perception'],
  'barbarian:ability-score-improvement': ['str', 'con'],
};

interface Setup {
  name?: string;
  speciesName?: string;
  traits?: object[];
  equipment?: string;
  tools?: string[];
  /** Leaves his class's choices to make. */
  unfinished?: boolean;
}

/** Puts Bram, who has a class, on the device with homebrew like this, and opens his sheet for printing. */
async function openBram(page: Page, { name = 'Bram', speciesName = 'Turnipfolk', traits = [], equipment, tools = [], unfinished }: Setup) {
  const item = { edition: '5.5e', source: 'homebrew' };
  const options = equipment === undefined ? [] : [{ id: 'a', name: 'A', text: equipment }];
  const records = {
    homebrew: [
      {
        schemaVersion: 1, id: ID.species, kind: 'species', ...DATES,
        item: { ...item, id: ID.species, name: speciesName, features: traits, choices: [], creatureType: 'Plant', size: 'Small', speed: 25 },
      },
      {
        schemaVersion: 1, id: ID.background, kind: 'background', ...DATES,
        item: {
          ...item, id: ID.background, name: 'Toll Keeper', features: [], skills: ['insight'], tools,
          choices: [{ id: 'eq', label: '', count: { 1: 1 }, kind: 'equipment', options }],
        },
      },
    ],
    characters: [{
      schemaVersion: 1, id: 'bram', edition: '5.5e', name, level: 5,
      speciesId: ID.species, classId: 'barbarian', backgroundId: ID.background,
      baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
      choices: { [`${ID.background}:eq`]: ['a'], ...(unfinished ? {} : BARBARIAN) },
      armorId: null, shield: false, trackersUsed: {}, currentHp: null, overrides: {}, ...DATES,
    }],
  };
  await page.goto('');
  await page.getByRole('heading', { name: 'The roll' }).waitFor();
  await page.evaluate(async (all) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pathazar');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction(['homebrew', 'characters'], 'readwrite');
    for (const [store, rows] of Object.entries(all)) for (const row of rows) transaction.objectStore(store).put(row);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    db.close();
  }, records);
  await page.goto('#/c/bram');
  await page.reload();
  await page.getByLabel('Species').waitFor();
  await page.setViewportSize(PRINTED_AREA);
}

/** Page 1 is one page with 10 mm to spare, and everything is on the paper with nothing off the edge or cut. */
async function expectToFit(page: Page, texts: string[], what = '') {
  const rest = await page.addStyleTag({ content: '.print-features, .print-more { display: none !important }' });
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g), what).toHaveLength(1);
  await rest.evaluate((style) => (style as unknown as HTMLElement).remove());

  await page.emulateMedia({ media: 'print' });
  const { needed, words, outside } = await page.locator('.print-sheet').evaluate((sheet, width) => {
    const front = sheet.querySelector<HTMLElement>('.print-front')!;
    front.style.minHeight = '0';
    const height = front.getBoundingClientRect().height;
    front.style.minHeight = '';
    const all = [...sheet.querySelectorAll<HTMLElement>('*')].filter((e) => !e.closest('.print-lines'));
    return {
      needed: height,
      words: (sheet as HTMLElement).innerText.replace(/\s+/g, ' '),
      outside: all
        .filter((e) => e.getBoundingClientRect().right > width + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow === 'hidden')
        .map((e) => e.outerHTML.slice(0, 80)),
    };
  }, PRINTED_AREA.width);
  await page.emulateMedia({ media: null });
  expect(outside, what).toEqual([]);
  for (const text of texts) expect(words, what).toContain(text);
  expect(needed, what).toBeLessThan(PRINTED_AREA.height - 38);
}

const words = (n: number) => Array.from({ length: Math.ceil(n / 9) }, (_, i) => `Turnip${i}`).join(', ');

for (const length of [100, 200, 300, 450, 600, 900, 2000, 15_000]) {
  test(`homebrew equipment ${length} characters long`, async ({ page }) => {
    const equipment = words(length);
    await openBram(page, { equipment });
    await expectToFit(page, [equipment]);
    // On page 1 as long as there is room.
    const front = page.locator('.print-front');
    if (length <= 200) await expect(front).toContainText(equipment);
    if (length >= 2000) await expect(front).toContainText('More on the next page.');
  });
}

const trait = (i: number, tracker: object, name = `Trait ${i}`) => ({
  id: `t${i}`, name, level: 1, text: '',
  tracker: { id: `t${i}`, name: `Tracker number ${i}`, shortRest: 1, longRest: 'all', ...tracker },
});

for (const count of [3, 8, 40]) {
  test(`${count} homebrew trackers with boxes, and as many to count`, async ({ page }) => {
    const traits = Array.from({ length: count * 2 }, (_, i) => trait(i, i % 2 ? { mode: 'counter', max: null } : { max: 12 }));
    await openBram(page, { traits, equipment: words(400) });
    await expectToFit(page, [...traits.map((t) => t.tracker.name), words(400)]);
    await expect(page.locator('.print-sheet .tick-box')).toHaveCount(count * 12 + 3); // with the Rages
  });
}

test('names as long as the top of the page takes in full', async ({ page }) => {
  await openBram(page, { name: 'W'.repeat(100), speciesName: 'W'.repeat(60), equipment: words(200) });
  await expectToFit(page, ['W'.repeat(100), 'W'.repeat(60), words(200)]);
  await expect(page.locator('.print-front')).toContainText('W'.repeat(60));
});

test('long trait text prints in full, after page 1', async ({ page }) => {
  const paragraphs = [words(1500), words(3000), 'W'.repeat(1000)];
  const longest = words(15_000);
  const trait = (id: string, name: string, text: string) => ({ id, name, level: 1, text });
  await openBram(page, {
    traits: [trait('rooted', 'Rooted', paragraphs.join('\n\n')), trait('leafy', 'Leafy', longest)],
    equipment: words(200),
  });
  // Page 1 is as it would be without them, and every word of them is on the paper.
  await expectToFit(page, ['Rooted', 'Leafy', ...paragraphs, longest, words(200)]);
  await expect(page.locator('.print-front')).not.toContainText('Turnip500');
});

test('the longest names, tools and picks', async ({ page }) => {
  const wide = 'W'.repeat(200);
  const options = Array.from({ length: 30 }, (_, i) => ({ id: `o${i}`, name: `Option ${i}`, text: '' }));
  const tools = words(1500).split(', ');
  const pick = { id: 'pick', name: 'Pick', level: 1, text: '', choices: [{ id: 'pick', label: wide, count: { 1: 30 }, kind: 'plain', options }] };
  await openBram(page, {
    name: 'W'.repeat(100),
    unfinished: true,
    speciesName: wide,
    traits: [pick, trait(1, { name: wide, max: 12 }), trait(2, { name: wide, mode: 'counter', max: 999 })],
    tools,
    equipment: words(500),
  });
  await expectToFit(page, [wide, tools.join(', '), words(500)]);
});
