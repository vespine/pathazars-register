import { expect, test, type Page } from '@playwright/test';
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

/** With more ticks and choices than page 1 holds, the last of them follow it, before the features. */
const PAST_PAGE_ONE = '.print-more, .print-features';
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

for (const cls of ['barbarian', 'fighter', 'monk', 'rogue']) {
  // Every choice and counter is somewhere on paper, whichever page has room for it.
  const expectAll = async (page: Page, labels: string[]) => {
    const text = await page.locator('.print-front, .print-more').allTextContents();
    for (const label of labels) expect(text.join('\n'), label).toContain(label);
  };
  const trackers = {
    barbarian: ['Rages', 'Relentless Rage uses', 'Persistent Rage', 'Intimidating Presence'],
    fighter: ['Second Wind', 'Action Surge', 'Indomitable'],
    monk: ['Focus Points', 'Uncanny Metabolism', 'Wholeness of Body'],
    rogue: ['Stroke of Luck'],
  }[cls]!;
  const ofSubclass = ['Intimidating Presence', 'Wholeness of Body'];
  const improvements = { barbarian: [8, 12, 16], fighter: [6, 8, 12, 14, 16], monk: [8, 12, 16], rogue: [8, 10, 12, 16] }[
    cls
  ]!.map((level) => `Ability Score Improvement (level ${level})`);
  const ownChoice = { barbarian: 'Weapon Mastery', fighter: 'Weapon Mastery', monk: 'Monk skills', rogue: 'Expertise' }[cls]!;
  const notTrained = cls === 'monk' || cls === 'rogue';
  const worn = notTrained
    ? 'Plate Armor (not trained) (Disadvantage on Stealth) (needs Strength 15: speed −10 ft), Shield (not trained)'
    : 'Half Plate Armor (Disadvantage on Stealth), Shield';
  const ownEquipment = {
    barbarian: 'Explorer’s Pack, 15 GP',
    fighter: 'Dungeoneer’s Pack, 11 GP',
    monk: 'Explorer’s Pack, 11 GP',
    rogue: 'Burglar’s Pack, 8 GP',
  }[cls]!;

  test(`a finished level 20 ${cls} has page 1 on one page, and loses nothing`, async ({ page }) => {
    await signTheRegister(page);
    await page.setViewportSize(PRINTED_AREA);
    await finishCharacter(page, '20', { cls });
    // The longest there is to fit: the equipment spelled out, and the most to say about what is worn.
    for (const item of [cls, 'Soldier']) {
      await page.getByRole('button', { name: new RegExp(`${item} starting equipment`, 'i') }).click();
      const longest = item === 'fighter' ? /^B / : /^A /;
      await page.getByRole('dialog').getByRole('radio', { name: longest }).check();
      await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
    }
    // Armour a class isn't trained in is only there when it was left on from another class.
    if (notTrained) {
      await page.getByLabel('Strength score').fill('1');
      await page.getByLabel('Class', { exact: true }).selectOption('fighter');
    }
    await page.getByLabel('Armour worn').selectOption(notTrained ? 'plate' : 'half-plate');
    await page.getByRole('checkbox', { name: 'Shield' }).check();
    if (notTrained) await page.getByLabel('Class', { exact: true }).selectOption(cls);
    await expectPageOne(page, cls, PAST_PAGE_ONE, MOST_AT_20);
    await page.emulateMedia({ media: 'print' });
    await expectSpareRoom(page);
    if (cls === 'monk') await expect(page.locator('.print-front')).toContainText('Focus Points');
    await expectAll(page, [
      ...trackers, ...improvements, ownChoice, 'Epic Boon', 'Boon of Truesight ability score',
      worn, 'Traveler’s Clothes, 14 GP', ownEquipment,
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
    await expectPageOne(page, cls, PAST_PAGE_ONE, MOST_AT_20);
    await page.emulateMedia({ media: 'print' });
    await expectSpareRoom(page);
    await expectAll(page, [...choices, ...trackers.filter((name) => !ofSubclass.includes(name))]);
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
