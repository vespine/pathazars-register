import { expect, test, type Page } from '@playwright/test';
import spells from '../src/content/srd52/spells.json' with { type: 'json' };
import { finishCharacter, signTheRegister } from './helpers';

const printButton = (page: Page) => page.getByRole('button', { name: 'Print or save as PDF' });

/** A4 between its margins, in CSS pixels. */
const PRINTED_AREA = { width: 703, height: 1032 };

/** Page count and page size in points, read from the PDF itself. */
async function pdf(page: Page) {
  const text = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(text)!;
  return {
    pages: text.match(/\/Type\s*\/Page\b/g)!.length,
    width: Number(box[1]),
    height: Number(box[2]),
  };
}

/**
 * Page 1 is one page, with the notes and attribution on it. Needs a viewport the size of the printed area.
 * `after` is what is printed on the pages that follow it, and `most` how many pages there may be in all.
 */
async function expectPageOne(page: Page, label: string, after = '.print-features', most = 4) {
  const { pages } = await pdf(page);
  expect(pages, label).toBeGreaterThanOrEqual(1);
  expect(pages, label).toBeLessThanOrEqual(most);

  // Without what follows it, there must be one page.
  const hidden = await page.addStyleTag({ content: `${after} { display: none !important }` });
  expect((await pdf(page)).pages, label).toBe(1);
  await hidden.evaluate((style) => (style as unknown as HTMLElement).remove());

  await page.emulateMedia({ media: 'print' });
  const front = page.locator('.print-front');
  await expect(front.getByRole('heading', { name: 'Notes' })).toBeVisible();
  await expect(front.getByText('This work includes material')).toBeVisible();
  const lines = await front.locator('.print-notes .print-lines').evaluate((box) => {
    const { bottom } = box.getBoundingClientRect();
    return [...box.children].filter((line) => line.getBoundingClientRect().bottom <= bottom).length;
  });
  expect(lines, label).toBeGreaterThanOrEqual(3);
  await page.emulateMedia({ media: null });
}

/**
 * At least 10 mm to spare on page 1, for tablets with wider letters. Needs a viewport the size of the
 * printed area, and print media.
 */
async function expectSpareRoom(page: Page) {
  const needed = await page.locator('.print-front').evaluate((front) => {
    (front as HTMLElement).style.minHeight = '0';
    const { height } = front.getBoundingClientRect();
    (front as HTMLElement).style.minHeight = '';
    return height;
  });
  expect(needed).toBeLessThan(PRINTED_AREA.height - 38);
}

test('a complete level 5 character is an A4 PDF of 2 to 4 pages', async ({ page }) => {
  await signTheRegister(page);
  await finishCharacter(page, '5');
  const { pages, width, height } = await pdf(page);
  expect(pages).toBeGreaterThanOrEqual(2);
  expect(pages).toBeLessThanOrEqual(4);
  expect(Math.abs(width - 595)).toBeLessThan(2);
  expect(Math.abs(height - 842)).toBeLessThan(2);
});

test('notes and attribution stay on page 1, whatever the level and choices', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);

  const check = async (what: string) => {
    for (const level of ['1', '2', '3', '4', '5', '20']) {
      await page.getByLabel('Level').selectOption(level);
      // Up to level 5 everything fits on page 1.
      if (level === '20') await expectPageOne(page, `${what}, level 20`, PAST_PAGE_ONE, MOST_AT_20);
      else await expectPageOne(page, `${what}, level ${level}`);
    }
  };

  await page.getByLabel('Class', { exact: true }).selectOption('barbarian');
  await check('class only');
  await finishCharacter(page, '5');
  await check('complete');
  await page.getByLabel('Background').selectOption('');
  await check('no background');
});

/** With more ticks and choices than page 1 holds, the last of them follow it, before the spells and the features. */
const PAST_PAGE_ONE = '.print-more, .print-spells, .print-features';
/** All the features. The finished Monk takes 5 pages with every font. */
const MOST_AT_20 = 5;

test('a finished Dragonborn Criminal shows the damage type, with page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await finishCharacter(page, '5', { species: 'dragonborn', background: 'criminal' });
  await expectPageOne(page, 'Dragonborn', PAST_PAGE_ONE);
  await page.emulateMedia({ media: 'print' });
  // The helper takes the last ancestor and the last of each equipment.
  await expect(page.locator('.print-front')).toContainText('White (Cold)');
  const equipment = page.locator('.print-front .print-equipment');
  await expect(equipment).toContainText('75 GP');
  await expect(equipment).toContainText('50 GP');
  await expect(equipment).not.toContainText('More on the next page.');
});

test('a finished Elf Criminal has page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await finishCharacter(page, '5', { species: 'elf', background: 'criminal' });
  await expectPageOne(page, 'Elf', PAST_PAGE_ONE);
});

test('an Elf with every choice still to make has page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await page.getByLabel('Level').selectOption('5');
  await page.getByLabel('Species').selectOption('elf');
  await page.getByLabel('Class', { exact: true }).selectOption('barbarian');
  await page.getByLabel('Background').selectOption('criminal');
  await expectPageOne(page, 'Elf', PAST_PAGE_ONE);
  await page.emulateMedia({ media: 'print' });
  const front = page.locator('.print-front');
  await expect(front).toContainText('Elven Lineage spellcasting ability');
  await expect(front).toContainText('Keen Senses');
});

test('a finished Wood Elf Monk Criminal has page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await finishCharacter(page, '5', { species: 'elf', background: 'criminal', cls: 'monk' });
  await expectPageOne(page, 'Monk', PAST_PAGE_ONE);
  await expect(page.locator('.print-spells')).toContainText('Druidcraft');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-sheet')).toContainText('Focus Points');
});

test('a Monk with every choice still to make has page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await page.getByLabel('Level').selectOption('5');
  await page.getByLabel('Species').selectOption('elf');
  await page.getByLabel('Class', { exact: true }).selectOption('monk');
  await page.getByLabel('Background').selectOption('criminal');
  await expectPageOne(page, 'Monk', PAST_PAGE_ONE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-front')).toContainText('Monk tool');
});

test('a Monk left in armour and a shield says so, with page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await finishCharacter(page, '5', { species: 'elf', background: 'criminal' });
  await page.getByLabel('Armour worn').selectOption('hide');
  await page.getByRole('checkbox', { name: 'Shield' }).check();
  await page.getByLabel('Class', { exact: true }).selectOption('monk');
  await expectPageOne(page, 'armoured Monk', PAST_PAGE_ONE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-front')).toContainText('Hide Armor (not trained), Shield (not trained)');
});

test('a finished Dragonborn Rogue Criminal has page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await finishCharacter(page, '5', { species: 'dragonborn', background: 'criminal', cls: 'rogue' });
  // The longest there is to fit: both equipment packages spelled out, and armour worn.
  for (const item of ['Rogue', 'Criminal']) {
    await page.getByRole('button', { name: new RegExp(`${item} starting equipment`) }).click();
    await page.getByRole('dialog').getByRole('radio', { name: /^A / }).check();
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  }
  await page.getByLabel('Armour worn').selectOption('leather');
  await expectPageOne(page, 'Rogue', PAST_PAGE_ONE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-sheet')).toContainText('Extra damage: 3d6');
  const front = page.locator('.print-front');
  await expect(front).toContainText('Thieves’ Cant');
  await expect(front).toContainText('★ Expertise');
  const equipment = front.locator('.print-equipment');
  await expect(equipment).toContainText('Burglar’s Pack, 8 GP');
  await expect(equipment).toContainText('Traveler’s Clothes, 16 GP');
  await expect(equipment).toContainText('Leather Armor');
  await expect(equipment).not.toContainText('More on the next page.');
  await expectSpareRoom(page);
});

test('a Rogue with every choice still to make has page 1 on one page', async ({ page }) => {
  await signTheRegister(page);
  await page.setViewportSize(PRINTED_AREA);
  await page.getByLabel('Level').selectOption('5');
  await page.getByLabel('Species').selectOption('dragonborn');
  await page.getByLabel('Class', { exact: true }).selectOption('rogue');
  await page.getByLabel('Background').selectOption('criminal');
  await expectPageOne(page, 'Rogue', PAST_PAGE_ONE);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-front')).toContainText('Expertise');
});

/** What each of these species has on paper besides its choices, at level 5. */
const SPECIES: Record<string, { trackers: string[]; spell?: string }> = {
  gnome: { trackers: [], spell: 'Prestidigitation' },
  goliath: { trackers: ['Giant Ancestry', 'Large Form'] },
  halfling: { trackers: [] },
  human: { trackers: [] },
  orc: { trackers: ['Adrenaline Rush', 'Relentless Endurance'] },
  tiefling: { trackers: [], spell: 'Hellish Rebuke' },
};
for (const [species, { trackers, spell }] of Object.entries(SPECIES)) {
  // An Acolyte has the most to choose, and a Monk the most to keep count of.
  test(`${species}: page 1 is one page and loses nothing, finished or not`, async ({ page }) => {
    await signTheRegister(page);
    await page.setViewportSize(PRINTED_AREA);
    await page.getByLabel('Level').selectOption('5');
    await page.getByLabel('Species').selectOption(species);
    await page.getByLabel('Class', { exact: true }).selectOption('monk');
    await page.getByLabel('Background').selectOption('acolyte');
    const holes = await page.getByRole('region', { name: /Holes in the record/ }).getByRole('button').allTextContents();
    const choices = holes.filter((hole) => !/^(Name|Ability scores)/.test(hole)).map((hole) => hole.replace(/: choose \d+$/, ''));
    expect(choices).toContain('Magic Initiate (Cleric) level 1 spell');
    await expectPageOne(page, `${species}, unfinished`, PAST_PAGE_ONE, 5);
    await page.emulateMedia({ media: 'print' });
    await expectSpareRoom(page);
    await expectAll(page, [...choices, ...trackers]);
    await page.emulateMedia({ media: null });

    await finishCharacter(page, '5', { species, background: 'acolyte', cls: 'monk' });
    await expectPageOne(page, `${species}, finished`, PAST_PAGE_ONE, 5);
    await page.emulateMedia({ media: 'print' });
    await expectSpareRoom(page);
    await expectAll(page, trackers);
    await expect(page.locator('.print-features')).toContainText('Two Cantrips. You learn two cantrips');
    if (spell) await expect(page.locator('.print-spells')).toContainText(spell);
  });
}

/** What the finished level 20 character of each class must have on paper. A new class adds one record. */
interface OnPaper {
  trackers: string[];
  /** Those of its subclass, which are only there once it is chosen. */
  subclassTrackers?: string[];
  /** The levels of the Ability Score Improvements after the first. */
  improvements: number[];
  /** The label of a choice of its own. */
  ownChoice: string;
  /** The end of its longest starting equipment, and which of the packages that is: A when missing. */
  equipment: string;
  longest?: 'B';
  /** What it wears besides a shield: half plate when missing. */
  armor?: 'plate';
  /** Those of the two that it isn't trained in. */
  notTrained?: ('armor' | 'shield')[];
  /** On page 1, where only some have room for it. */
  front?: string;
  /** How many pages it may take, when that is more than for most. */
  most?: number;
}
/** Trained in neither heavy armour nor shields. */
const UNARMOURED: Pick<OnPaper, 'armor' | 'notTrained'> = { armor: 'plate', notTrained: ['armor', 'shield'] };
const CLASSES: Record<string, OnPaper> = {
  barbarian: {
    trackers: ['Rages', 'Relentless Rage uses', 'Persistent Rage'], subclassTrackers: ['Intimidating Presence'],
    improvements: [8, 12, 16], ownChoice: 'Weapon Mastery', equipment: 'Explorer’s Pack, 15 GP',
  },
  bard: {
    trackers: ['Bardic Inspiration'],
    improvements: [8, 12, 16], ownChoice: 'Bonus Proficiencies', equipment: 'Entertainer’s Pack, 19 GP', ...UNARMOURED,
  },
  cleric: {
    trackers: ['Channel Divinity', 'Divine Intervention', 'Long Rests left after Wish'],
    improvements: [8, 12, 16], ownChoice: 'Divine Order', equipment: 'Priest’s Pack, 7 GP',
    // Five with most fonts, and a few lines more with a wide one.
    most: 6,
  },
  druid: {
    trackers: ['Wild Shape', 'Wild Resurgence: level 1 slot', 'Nature Magician'], subclassTrackers: ['Circle spell without a slot', 'Spell slots recovered'],
    improvements: [8, 12, 16], ownChoice: 'Known Forms', equipment: 'Herbalism Kit, 9 GP', armor: 'plate', notTrained: ['armor'], most: 7,
  },
  fighter: {
    trackers: ['Second Wind', 'Action Surge', 'Indomitable'],
    improvements: [6, 8, 12, 14, 16], ownChoice: 'Weapon Mastery', equipment: 'Dungeoneer’s Pack, 11 GP', longest: 'B',
  },
  monk: {
    trackers: ['Focus Points', 'Uncanny Metabolism'], subclassTrackers: ['Wholeness of Body'],
    improvements: [8, 12, 16], ownChoice: 'Monk skills', equipment: 'Explorer’s Pack, 11 GP', ...UNARMOURED, front: 'Focus Points',
  },
  paladin: {
    trackers: ['Lay On Hands: Hit Points', 'Channel Divinity'], subclassTrackers: ['Holy Nimbus'],
    improvements: [8, 12, 16], ownChoice: 'Fighting Style', equipment: 'Priest’s Pack, 9 GP',
    // Six with every font tried, and one to spare for a wider one.
    most: 7,
  },
  ranger: {
    trackers: ['Tireless', 'Nature’s Veil'],
    improvements: [8, 12, 16], ownChoice: 'Deft Explorer: Expertise', equipment: 'Explorer’s Pack, 7 GP', armor: 'plate', notTrained: ['armor'],
    // Five with most fonts, six with a wide one, and one to spare.
    most: 7,
  },
  rogue: {
    trackers: ['Stroke of Luck'],
    improvements: [8, 10, 12, 16], ownChoice: 'Expertise', equipment: 'Burglar’s Pack, 8 GP', ...UNARMOURED,
  },
  sorcerer: {
    trackers: ['Innate Sorcery', 'Sorcery Points', 'Sorcerous Restoration'], subclassTrackers: ['Dragon Wings'],
    improvements: [8, 12, 16], ownChoice: 'Metamagic options', equipment: 'Dungeoneer’s Pack, 28 GP', ...UNARMOURED, most: 6,
  },
  warlock: {
    trackers: ['Magical Cunning'], subclassTrackers: ['Dark One’s Own Luck', 'Hurl Through Hell'],
    improvements: [8, 12, 16], ownChoice: 'Eldritch Invocations', equipment: 'Scholar’s Pack, 15 GP', ...UNARMOURED,
    // Eight with most fonts, as the helper takes the invocations with the most to say, and one to spare.
    most: 9,
  },
  wizard: {
    trackers: ['Arcane Recovery'], subclassTrackers: ['Overchannel: times used'],
    improvements: [8, 12, 16], ownChoice: 'Scholar', equipment: 'Scholar’s Pack, 5 GP', ...UNARMOURED,
    // Six with most fonts here, and seven with a wide one.
    most: 7,
  },
};

/** Every choice and counter is somewhere on paper, whichever page has room for it. */
async function expectAll(page: Page, labels: string[]) {
  const text = await page.locator('.print-front, .print-more, .print-spells-unmade').allTextContents();
  for (const label of labels) expect(text.join('\n'), label).toContain(label);
}

for (const [cls, { trackers, subclassTrackers = [], armor = 'half-plate', notTrained = [], ...own }] of Object.entries(CLASSES)) {
  const improvements = own.improvements.map((level) => `Ability Score Improvement (level ${level})`);
  const marked = (part: 'armor' | 'shield', name: string) => (notTrained.includes(part) ? `${name} (not trained)` : name);
  const armorInWords = armor === 'plate'
    ? `${marked('armor', 'Plate Armor')} (Disadvantage on Stealth) (needs Strength 15: speed −10 ft)`
    : `${marked('armor', 'Half Plate Armor')} (Disadvantage on Stealth)`;
  const worn = `${armorInWords}, ${marked('shield', 'Shield')}`;

  test(`a finished level 20 ${cls} has page 1 on one page, and loses nothing`, async ({ page }) => {
    await signTheRegister(page);
    await page.setViewportSize(PRINTED_AREA);
    await finishCharacter(page, '20', { cls });
    // The longest there is to fit: the equipment spelled out, and the most to say about what is worn.
    for (const item of [cls, 'Soldier']) {
      await page.getByRole('button', { name: new RegExp(`${item} starting equipment`, 'i') }).click();
      const longest = item === cls && own.longest === 'B' ? /^B / : /^A /;
      await page.getByRole('dialog').getByRole('radio', { name: longest }).check();
      await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    }
    if (armor === 'plate') await page.getByLabel('Strength score').fill('1');
    // Armour a class isn't trained in is only there when it was left on from another class.
    if (notTrained.length > 0) await page.getByLabel('Class', { exact: true }).selectOption('fighter');
    await page.getByLabel('Armour worn').selectOption(armor);
    await page.getByRole('checkbox', { name: 'Shield' }).check();
    if (notTrained.length > 0) await page.getByLabel('Class', { exact: true }).selectOption(cls);
    await expectPageOne(page, cls, PAST_PAGE_ONE, own.most ?? MOST_AT_20);
    await page.emulateMedia({ media: 'print' });
    await expectSpareRoom(page);
    if (own.front) await expect(page.locator('.print-front')).toContainText(own.front);
    await expectAll(page, [
      ...trackers, ...subclassTrackers, ...improvements, own.ownChoice, 'Epic Boon', 'Boon of Truesight ability score',
      worn, 'Traveler’s Clothes, 14 GP', own.equipment,
    ]);
    await expect(page.locator('.print-features')).toContainText('Truesight. You have Truesight with a range of 60 feet.');
    // Hit Dice such as 20d12 stay on one line, inside their box.
    const dice = page.locator('.print-box').filter({ hasText: 'Hit Dice' }).locator('.print-big');
    const [lines, spill] = await dice.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const box = el.parentElement!.getBoundingClientRect();
      return [range.getClientRects().length, range.getBoundingClientRect().right - box.right];
    });
    expect(lines).toBe(1);
    expect(spill).toBeLessThan(0);

    // The numbers are at their widest here, so see that they fit the narrowest screen.
    await page.emulateMedia({ media: null });
    await page.setViewportSize({ width: 360, height: 780 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    const table = page.locator('.abilities table');
    const [needed, room] = await table.evaluate((el) => {
      const { paddingLeft, paddingRight } = getComputedStyle(el.parentElement!);
      return [el.getBoundingClientRect().width, el.parentElement!.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)];
    });
    expect(needed).toBeLessThanOrEqual(room);
  });

  test(`a level 20 ${cls} with every choice still to make has page 1 on one page, and loses nothing`, async ({ page }) => {
    await signTheRegister(page);
    await page.setViewportSize(PRINTED_AREA);
    await page.getByLabel('Level').selectOption('20');
    await page.getByLabel('Species').selectOption('dwarf');
    await page.getByLabel('Class', { exact: true }).selectOption(cls);
    await page.getByLabel('Background').selectOption('soldier');
    const holes = await page.getByRole('region', { name: /Holes in the record/ }).getByRole('button').allTextContents();
    const choices = holes.filter((hole) => !/^(Name|Ability scores)/.test(hole)).map((hole) => hole.replace(/: choose \d+$/, ''));
    expect(choices.length).toBeGreaterThan(10);
    await expectPageOne(page, cls, PAST_PAGE_ONE, own.most ?? MOST_AT_20);
    await page.emulateMedia({ media: 'print' });
    await expectSpareRoom(page);
    await expectAll(page, [...choices, ...trackers]);
  });
}

test('page 1 has room for the longest name', async ({ page }) => {
  await signTheRegister(page);
  await finishCharacter(page, '5');
  await page.getByLabel('Name').fill('W'.repeat(100));
  await page.addStyleTag({ content: '.print-features { display: none !important }' });
  expect((await pdf(page)).pages).toBe(1);
  await page.setViewportSize(PRINTED_AREA);
  await page.emulateMedia({ media: 'print' });
  await expectSpareRoom(page);
});

test('only the paper copy is printed, even with a picker open', async ({ page }) => {
  await signTheRegister(page);
  const paper = page.locator('.print-sheet');
  await expect(paper).toBeHidden();
  await page.getByRole('button', { name: /Languages/ }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(paper).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('button:visible, a:visible, input:visible, .banner:visible')).toHaveCount(0);
});

test('a long name with no spaces stays on the page', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Name').fill('W'.repeat(60));
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize(PRINTED_AREA);
  await expect(page.locator('.print-sheet').getByText('W'.repeat(60))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(PRINTED_AREA.width);
  const overflowing = await page
    .locator('.print-sheet *')
    .evaluateAll((all, width) => all.filter((e) => e.getBoundingClientRect().right > width).length, PRINTED_AREA.width);
  expect(overflowing).toBe(0);
});

test('the button opens the print screen once', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { calls: number };
    w.calls = 0;
    window.print = () => void w.calls++;
  });
  await signTheRegister(page);
  await printButton(page).click();
  expect(await page.evaluate(() => (window as unknown as { calls: number }).calls)).toBe(1);
});

const DATES = { createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };

/** Puts Bram on the device with a class of his own, and opens his sheet. */
async function openBram(page: Page, features: object[], choices: Record<string, string[]>, change: object = {}) {
  const homebrew = {
    schemaVersion: 2, id: 'hb-lamplighter', kind: 'class', ...DATES,
    item: {
      id: 'hb-lamplighter', name: 'Lamplighter', edition: '5.5e', source: 'homebrew', hitDie: 6, fixedHp: 4, saves: ['int', 'wis'],
      weapons: [], armor: [], shields: false, tools: [], choices: [], features,
    },
  };
  const character = {
    schemaVersion: 1, id: 'bram', edition: '5.5e', name: 'Bram', level: 20, speciesId: 'elf', classId: 'hb-lamplighter',
    backgroundId: 'criminal', baseScores: { str: 8, dex: 14, con: 13, int: 18, wis: 12, cha: 10 }, choices,
    armorId: null, shield: false, trackersUsed: {}, currentHp: null, overrides: {}, ...DATES, ...change,
  };
  await page.goto('');
  await page.getByRole('heading', { name: 'The roll' }).waitFor();
  await page.evaluate(async (records) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pathazar');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = db.transaction(['homebrew', 'characters'], 'readwrite');
    transaction.objectStore('homebrew').put(records.homebrew);
    transaction.objectStore('characters').put(records.character);
    await new Promise((resolve) => (transaction.oncomplete = resolve));
    db.close();
  }, { homebrew, character });
  await page.goto('#/c/bram');
  await page.reload();
  await page.getByLabel('Species').waitFor();
}

const FULL = { ability: 'int', restore: 'long', slots: { 1: { 1: 4, 2: 3, 3: 3, 4: 3, 5: 3, 6: 2, 7: 2, 8: 1, 9: 1 } } };
const spellChoice = (id: string, label: string, count: number, filter: object, more = {}) => ({
  id, label, count: { 1: count }, kind: 'spell', options: [], spells: { lists: { 1: ['wizard'] }, min: 1, max: 'slots', ...filter }, ...more,
});

/** Opens the sheet of Bram, a level 20 caster of an invented class, with 25 of the 44 spells in his book prepared. */
async function openCaster(page: Page) {
  const wizard = spells.filter((s) => s.lists.includes('wizard') && s.level > 0);
  // The widest table and the longest times and components, then five of each level.
  const longest = ['teleport', 'counterspell', 'secret-chest', 'clone', 'wish'];
  const others = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => wizard.filter((s) => s.level === n).slice(0, 5).map((s) => s.id));
  const book = [...new Set([...longest, ...others])].slice(0, 44);
  const choices = [
    spellChoice('book', 'Lamplighter spellbook', 44, {}, { book: true }),
    spellChoice('prepared', 'Lamplighter spells', 25, { among: 'book' }),
  ];
  await openBram(page, [{ id: 'lamplight', name: 'Lamplight', level: 1, text: 'You cast by lamplight.', spellcasting: FULL, choices }], {
    'hb-lamplighter:book': book, 'hb-lamplighter:prepared': book.slice(0, 25),
  });
}

test('a level 20 caster has page 1 on one page, then a spell page, with descriptions only when ticked', async ({ page }) => {
  await openCaster(page);
  await page.setViewportSize(PRINTED_AREA);
  await expectPageOne(page, 'caster', PAST_PAGE_ONE, 5);
  const listed = (await pdf(page)).pages;

  /** What sticks out on the right of the paper, or of its column. */
  const cutOff = () =>
    page.locator('.print-sheet').evaluate((sheet) => {
      const { right } = sheet.getBoundingClientRect();
      const wide = [...sheet.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > right + 1);
      const tables = [...sheet.querySelectorAll('.spell-table')].filter((e) => e.scrollWidth > e.clientWidth + 1);
      return [...wide, ...tables].map((e) => `${e.className}: ${e.textContent!.slice(0, 40)}`);
    });
  await page.emulateMedia({ media: 'print' });
  const spellPage = page.locator('.print-spells');
  await expect(spellPage).toHaveCSS('break-before', 'page');
  await expect(page.locator('.print-front')).not.toContainText('Counterspell');
  // The 25 prepared and the 19 others in the book.
  await expect(spellPage.locator('tbody').nth(0).locator('tr')).toHaveCount(25);
  await expect(spellPage.locator('tbody').nth(1).locator('tr')).toHaveCount(19);
  await expect(spellPage.locator('.print-slot .tick-box')).toHaveCount(22);
  // Big enough for a pencil: 5 mm.
  const box = (await spellPage.locator('.tick-box').first().boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThan(18.9);
  await expect(spellPage).not.toContainText('Teleportation Outcome');
  expect(await cutOff()).toEqual([]);

  await page.emulateMedia({ media: null });
  await page.getByLabel('Print the spell descriptions too').check();
  expect((await pdf(page)).pages).toBeGreaterThan(listed);
  await page.emulateMedia({ media: 'print' });
  await expect(spellPage).toContainText('Teleportation Outcome');
  await expect(spellPage.locator('h4')).toHaveCount(44);
  expect(await cutOff()).toEqual([]);

  // The tick isn't kept.
  await page.emulateMedia({ media: null });
  await page.reload();
  await expect(page.getByLabel('Print the spell descriptions too')).not.toBeChecked();
});

test('nobody without spells is asked about their descriptions', async ({ page }) => {
  await signTheRegister(page);
  await expect(printButton(page)).toBeVisible();
  await expect(page.getByLabel('Print the spell descriptions too')).toHaveCount(0);
});

test('spells take no more sheets than they need', async ({ page }) => {
  const lamp = { id: 'lamplight', name: 'Lamplight', level: 1, text: '', spellcasting: FULL };
  const uses = (n: number) => Array.from({ length: n }, (_, i) => ({
    id: `u${i}`, name: `Trick ${i}`, level: 1, text: '', tracker: { id: `u${i}`, name: `Trick ${i}`, max: 3, shortRest: 0, longRest: 'all' },
  }));
  const breaks = async () => {
    await page.emulateMedia({ media: 'print' });
    const value = await page.locator('.print-spells').evaluate((e) => getComputedStyle(e).breakBefore);
    await page.emulateMedia({ media: null });
    return value;
  };
  await page.setViewportSize(PRINTED_AREA);
  // A little that page 1 had no room for shares their sheet, and a lot does not.
  await openBram(page, [lamp, ...uses(16)], {}, { speciesId: null });
  await expect(page.locator('.print-more')).toHaveCount(1);
  expect(await breaks()).toBe('auto');
  await openBram(page, [lamp, ...uses(60)], {}, { speciesId: null });
  expect(await breaks()).toBe('page');
});

test('a spell choice with the longest label leaves room to write', async ({ page }) => {
  const label = 'W'.repeat(30) + ' ' + 'turnip '.repeat(20).trim();
  await openBram(page, [{
    id: 'lamplight', name: 'Lamplight', level: 1, text: '', spellcasting: FULL, choices: [spellChoice('prepared', label, 9, {})],
  }], {});
  await page.setViewportSize(PRINTED_AREA);
  await page.emulateMedia({ media: 'print' });
  const row = page.locator('.print-spells .print-unmade');
  const widths = await row.locator('.blank').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().width));
  expect(widths).toHaveLength(4);
  // 40 mm.
  expect(Math.min(...widths)).toBeGreaterThan(150);
  const [right, edge] = await row.evaluate((e) => [
    Math.max(...[...e.children].map((c) => c.getBoundingClientRect().right)), e.getBoundingClientRect().right,
  ]);
  expect(right).toBeLessThanOrEqual(edge! + 1);
});

test('a spell’s facts and the key stay with what follows them', async ({ page }) => {
  await openCaster(page);
  await page.getByLabel('Print the spell descriptions too').check();
  await page.emulateMedia({ media: 'print' });
  for (const what of ['.spell-facts', '.print-key']) {
    await expect(page.locator(`.print-spells ${what}`).first(), what).toHaveCSS('break-after', 'avoid');
  }
});

test('homebrew with the most that a file may ask for still opens quickly', async ({ page }) => {
  const row = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [i + 1, 12]));
  const text = 'turnip '.repeat(400);
  const ids = spells.map((s) => s.id);
  const features = Array.from({ length: 200 }, (_, i) => ({
    id: `f${i}`, name: `Lamp ${i}`, level: 1, text,
    tracker: { id: `t${i}`, name: `Wicks ${i}`, max: 12, shortRest: 0, longRest: 'all' },
    ...(i < 10 && { spellcasting: { ability: 'int', restore: 'long', slots: { 1: row } } }),
    ...(i < 5 && { effects: [{ kind: 'spells', spells: { 1: ids.slice(i * 50, i * 50 + 100) }, free: { uses: 12, shortRest: 0, longRest: 'all' } }] }),
    ...(i < 200 && { choices: [spellChoice(`c${i}`, `Glow ${i}`, 1, {})] }),
  }));
  const began = Date.now();
  await openBram(page, features, {});
  // About 2 seconds, and room for a slow computer.
  expect(Date.now() - began).toBeLessThan(6000);
  await expect(page.getByRole('region', { name: 'Spells', exact: true })).toBeVisible();
  // Numbers, on the screen and on paper.
  await expect(page.locator('.use-boxes, .tick-box')).toHaveCount(0);
  await expect(page.getByLabel('Wicks 0 used', { exact: true })).toBeVisible();
});
