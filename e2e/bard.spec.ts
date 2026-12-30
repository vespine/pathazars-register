import { expect, test, type Page } from '@playwright/test';
import { clearDatabase, finishCharacter, load, offlineReady, signTheRegister, snapshot } from './helpers';

const spellPanel = (page: Page) => page.getByRole('region', { name: 'Spells' });
const search = (page: Page) => page.getByRole('dialog').getByRole('searchbox', { name: 'Search by name' });

/** Opens a choice of spells through its button on the sheet. */
async function openSpells(page: Page, choice: string) {
  await spellPanel(page).getByRole('button', { name: new RegExp(`^${choice}`) }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: choice })).toBeVisible();
}

/** Finds each spell by typing some of its name, and ticks it. */
async function pickSpells(page: Page, choice: string, spells: [typed: string, name: string][]) {
  await openSpells(page, choice);
  const dialog = page.getByRole('dialog');
  for (const [typed, name] of spells) {
    await search(page).fill(typed);
    await dialog.getByRole('checkbox', { name: new RegExp(`^${name}`) }).check();
  }
  await expect(dialog.getByText(`${spells.length} of ${spells.length} chosen`)).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();
  // Once closed it has no role, but it is on the page for a moment more, and its fields could be found.
  await expect(page.locator('dialog')).toHaveCount(0);
}

/** What the only character has spent, as saved on the device. */
const storedUses = (page: Page) =>
  page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open('pathazar');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction('characters').objectStore('characters').getAll();
          all.onerror = () => reject(all.error);
          all.onsuccess = () => {
            request.result.close();
            resolve(all.result[0]?.trackersUsed);
          };
        };
      }),
  );

const CANTRIPS: [string, string][] = [['danc', 'Dancing Lights'], ['vicious', 'Vicious Mockery']];
/** The four that the rules recommend, and two of level 2. */
const PREPARED: [string, string][] = [
  ['charm', 'Charm Person'], ['color', 'Color Spray'], ['whisp', 'Dissonant Whispers'], ['healing w', 'Healing Word'],
  ['invis', 'Invisibility'], ['sugg', 'Suggestion'],
];

test('a Bard picks spells by searching, casts, and comes back from a backup, all offline', async ({ page, context }, info) => {
  await page.goto('');
  await offlineReady(page);
  await context.setOffline(true);
  await signTheRegister(page);
  await page.getByLabel('Level').selectOption('3');
  await page.getByLabel('Class', { exact: true }).selectOption('bard');
  await pickSpells(page, 'Bard cantrips', CANTRIPS);
  await pickSpells(page, 'Prepared Bard spells', PREPARED);
  await finishCharacter(page, '3', { cls: 'bard' });

  const panel = spellPanel(page);
  // Charisma 15: 8 + 2 + 2, and 2 + 2.
  await expect(panel).toContainText('Spell save DC 12');
  await expect(panel).toContainText('Spell attack +4');
  for (const [, name] of [...CANTRIPS, ...PREPARED]) {
    await expect(panel.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
  }
  const slot = (level: number, n: number) => panel.getByRole('checkbox', { name: `Level ${level} slot ${n} spent` });
  // His uses are beside the slots, and nowhere else.
  const inspiration = panel.getByRole('group', { name: 'Bardic Inspiration' }).getByRole('checkbox');
  await expect(inspiration).toHaveCount(2);
  await expect(page.getByRole('group', { name: 'Bardic Inspiration' })).toHaveCount(1);
  await expect(panel.getByRole('group', { name: 'Bardic Inspiration' })).toContainText('Bardic Die: D6');
  await page.getByRole('region', { name: 'Features' }).getByRole('button', { name: 'Uses: under Spells.' }).click();
  await expect(panel.getByRole('heading', { name: 'Spells' })).toBeFocused();
  await expect(inspiration.first()).toBeInViewport();
  await expect(panel.getByRole('checkbox')).toHaveCount(6 + 2);
  await inspiration.first().check();
  await slot(1, 1).check();
  await slot(2, 1).check();
  await page.getByRole('button', { name: 'Short rest' }).click();
  await expect(slot(1, 1)).toBeChecked();
  await expect(inspiration.first()).toBeChecked();
  await expect(slot(2, 1)).toBeChecked();
  await page.getByRole('button', { name: 'Long rest' }).click();
  await expect(panel.getByRole('checkbox', { checked: true })).toHaveCount(0);

  await inspiration.first().check();
  await slot(1, 1).check();
  const built = await snapshot(page);
  await expect.poll(() => storedUses(page)).toMatchObject({ 'bard:spellcasting/slots-1': 1, 'bard:bardic-inspiration': 1 });
  await page.reload();
  await expect(slot(1, 1)).toBeChecked();
  expect(await snapshot(page)).toEqual(built);

  await page.emulateMedia({ media: 'print' });
  const paper = page.locator('.print-spells');
  for (const [, name] of [...CANTRIPS, ...PREPARED]) await expect(paper).toContainText(name);
  await expect(paper.locator('.print-slot .tick-box')).toHaveCount(6);
  await expect(page.locator('.print-features')).toContainText('Bardic Die: D6');
  await page.emulateMedia({ media: null });

  await page.getByRole('link', { name: 'Back to the roll' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).click();
  const backup = info.outputPath('bard.pathazar.json');
  await (await download).saveAs(backup);
  await clearDatabase(page);
  await page.reload();
  await expect(page.getByText('No names in the register yet.')).toBeVisible();
  await load(page, backup);
  await page.getByRole('listitem', { name: 'Thora' }).getByRole('link', { name: 'Open Thora' }).click();
  await expect(slot(1, 1)).toBeChecked();
  expect(await snapshot(page)).toEqual(built);
});

for (const width of [800, 360]) {
  test(`in every picker, a box is level with the name beside it, at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signTheRegister(page);
    await page.getByLabel('Level').selectOption('3');
    await page.getByLabel('Class', { exact: true }).selectOption('bard');
    await page.getByLabel('Background').selectOption('soldier');
    const dialog = page.getByRole('dialog');
    const holes = page.getByRole('region', { name: /Holes in the record/ });
    for (const [hole, text] of [
      ['Bard skills', 'Already have this'], ['Bard starting equipment', 'Leather Armor'], ['Bard subclass', 'Plumb the Depths'],
      ['Prepared Bard spells', 'Concentration'],
    ] as const) {
      await holes.getByRole('button', { name: new RegExp(hole) }).click();
      await expect(dialog.locator('.option').filter({ hasText: text }).first()).toBeVisible();
      // How far the middle of each box is from the middle of the first line beside it.
      const off = await dialog.locator('.option').evaluateAll((rows) => rows.map((row) => {
        const middle = ({ top, bottom }: DOMRect) => (top + bottom) / 2;
        const line = document.createRange();
        line.selectNodeContents(document.createTreeWalker(row, NodeFilter.SHOW_TEXT).nextNode()!);
        return Math.abs(middle(row.querySelector('input')!.getBoundingClientRect()) - middle(line.getClientRects()[0]!));
      }));
      expect(off.length, hole).toBeGreaterThan(0);
      expect(Math.max(...off), hole).toBeLessThan(2);
      await dialog.getByRole('button', { name: 'Done' }).click();
      await expect(page.locator('dialog')).toHaveCount(0);
    }
  });

  test(`the search box stays in view over a long list, with a keyboard up, at ${width} wide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 500 });
    await signTheRegister(page);
    // Magical Secrets makes this the longest list of all.
    await page.getByLabel('Level').selectOption('20');
    await page.getByLabel('Class', { exact: true }).selectOption('bard');
    await openSpells(page, 'Prepared Bard spells');
    const dialog = page.getByRole('dialog');
    const top = (await search(page).boundingBox())!.y;
    await dialog.getByRole('button', { name: 'Show more' }).scrollIntoViewIfNeeded();
    await expect(dialog.getByRole('checkbox').first()).not.toBeInViewport();
    await expect(search(page)).toBeInViewport({ ratio: 1 });
    expect((await search(page).boundingBox())!.y).toBe(top);
    await expect(dialog.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });

    // A search starts its list from the top, under the box.
    await search(page).fill('wish');
    await expect(dialog.getByRole('checkbox', { name: /^Wish/ })).toBeInViewport({ ratio: 1 });
    await expect(search(page)).toBeInViewport({ ratio: 1 });
  });
}
