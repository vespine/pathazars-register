import { expect, test, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const panel = (page: Page) => page.getByRole('region', { name: 'Spells' });
const pick = (page: Page, label: string) => panel(page).getByRole('button', { name: new RegExp(`^${label}`) });
const holes = (page: Page) => page.getByRole('region', { name: /Holes in the record/ });
const spell = (page: Page, name: string) => panel(page).getByRole('button', { name: new RegExp(`^${name}`) });

/** Opens a choice of spells, ticks or unticks each of these, and closes it. */
async function tick(page: Page, label: string, ...names: string[]) {
  await pick(page, label).click();
  const dialog = page.getByRole('dialog');
  for (const name of names) {
    await dialog.getByRole('searchbox').fill(name);
    await dialog.getByRole('checkbox', { name: new RegExp(`^${name}`) }).click();
  }
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
}

test('a Wizard fills the spellbook, prepares from it, and copies a spell into it', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Class', { exact: true }).selectOption('wizard');
  // Nothing can be prepared from an empty book.
  await pick(page, 'Prepared Wizard spells').click();
  await expect(page.getByRole('dialog')).toContainText('Put some spells in the spellbook first.');
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);

  // Each list says what it is.
  await pick(page, 'Spells in your spellbook').click();
  await expect(page.getByRole('dialog')).toContainText('Your spellbook holds the spells you know.');
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);

  await tick(page, 'Spells in your spellbook', 'Detect Magic', 'Feather Fall', 'Mage Armor', 'Magic Missile', 'Sleep', 'Thunderwave');
  await tick(page, 'Prepared Wizard spells', 'Mage Armor', 'Magic Missile', 'Sleep', 'Thunderwave');
  await expect(spell(page, 'Sleep')).toBeVisible();
  await expect(holes(page)).not.toContainText('spellbook');

  // Out of the book, it can't be cast. Back in, it is prepared again.
  await tick(page, 'Spells in your spellbook', 'Sleep');
  await expect(spell(page, 'Sleep')).toHaveCount(0);
  await expect(holes(page)).toContainText('Spells in your spellbook: 1 more');
  await expect(holes(page)).toContainText('Prepared Wizard spells: 1 more');
  await tick(page, 'Spells in your spellbook', 'Sleep');
  await expect(spell(page, 'Sleep')).toBeVisible();

  await expect(pick(page, 'Spells copied into your spellbook')).toContainText('None yet');
  await tick(page, 'Spells copied into your spellbook', 'Shield');
  await expect(pick(page, 'Spells copied into your spellbook')).toContainText('1 chosen');
  await panel(page).getByText('In the spellbook, not prepared').click();
  await expect(spell(page, 'Shield')).toBeVisible();
  await expect(panel(page).getByText('You can cast the ones marked Ritual from the book, as a ritual.')).toBeVisible();
});

/**
 * The longest that the browser took to show the result of any one touch or key since the last call, in
 * milliseconds. 0 when each took less than 16, as it says nothing of those.
 */
async function slowest(page: Page): Promise<number> {
  // Each is reported only after it has been drawn.
  await page.waitForTimeout(500);
  const taken = await page.evaluate(() => {
    const w = window as unknown as { taken: number[] };
    return w.taken.splice(0);
  });
  return Math.max(0, ...taken);
}

test('a level 20 Wizard, the longest there is, fits the narrowest screen and the paper, and stays quick', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 360, height: 780 });
  await signTheRegister(page);
  await finishCharacter(page, '20', { cls: 'wizard' });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBe(0);
  await panel(page).getByText('In the spellbook, not prepared').click();
  expect(await overflow()).toBe(0);
  await expect(panel(page).getByText('Slot levels to recover: 10')).toBeVisible();
  await expect(panel(page).getByText('Cast it without a slot, as often as you like.')).toHaveCount(2);

  // A tablet is much slower than this computer.
  const cdp = await page.context().newCDPSession(page);
  const dialog = page.getByRole('dialog');
  const openings: number[] = [];
  for (let i = 0; i < 3; i++) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    // The first opening after a start is the slowest there is.
    await page.reload();
    await expect(pick(page, 'Spells in your spellbook')).toBeVisible();
    await page.evaluate(() => {
      const w = window as unknown as { taken: number[] };
      w.taken = [];
      new PerformanceObserver((list) => w.taken.push(...list.getEntries().map((e) => e.duration)))
        .observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await pick(page, 'Spells in your spellbook').click();
    await expect(dialog.getByRole('checkbox').first()).toBeVisible();
    openings.push(await slowest(page));
  }
  // The fastest counts: a busy machine slows some openings, but slower code slows them all.
  expect(Math.min(...openings), `opening the list: ${openings.join(', ')} ms`).toBeLessThan(200);
  expect(Math.min(...openings), 'or else nothing is being measured').toBeGreaterThan(0);
  await dialog.getByRole('searchbox').click();
  await slowest(page);
  for (const letter of 'wall of') {
    await page.keyboard.press(letter === ' ' ? 'Space' : letter);
    expect(await slowest(page), `typing "${letter}"`).toBeLessThan(200);
  }
  await expect(dialog.getByRole('checkbox', { name: /^Wall of/ })).toHaveCount(4);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  expect(await dialog.locator('.dialog-content').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await dialog.getByRole('button', { name: 'Done' }).click();

  // Every spell in the book is on paper, with its description.
  await page.getByLabel('Print the spell descriptions too').check();
  await page.setViewportSize({ width: 703, height: 1032 });
  await page.emulateMedia({ media: 'print' });
  const paper = page.locator('.print-spells');
  // 5 cantrips, 25 prepared, 2 mastered and 2 signature spells, and the 24 others in the book.
  await expect(paper.locator('h4')).toHaveCount(58);
  const cutOff = await page.locator('.print-sheet').evaluate((sheet) => {
    const { right } = sheet.getBoundingClientRect();
    const wide = [...sheet.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > right + 1);
    const tables = [...sheet.querySelectorAll('.spell-table')].filter((e) => e.scrollWidth > e.clientWidth + 1);
    return [...wide, ...tables].map((e) => `${e.className}: ${e.textContent!.slice(0, 40)}`);
  });
  expect(cutOff).toEqual([]);
});
