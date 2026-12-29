import { expect, test, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const panel = (page: Page) => page.getByRole('region', { name: 'Spells' });
const spell = (page: Page, name: string) => panel(page).getByRole('button', { name: new RegExp(`^${name}`) });

/** Picks a Fighting Style and opens its cantrips, to see that they come from the right list. */
async function pickStyle(page: Page, style: string, offered: string, notOffered: string) {
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: /^Fighting Style/ }).click();
  await dialog.getByRole('radio', { name: new RegExp(`^${style}`) }).check();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: new RegExp(`^${style} cantrips`) }).first().click();
  await expect(dialog.getByRole('checkbox', { name: new RegExp(`^${offered}`) })).toBeVisible();
  await expect(dialog.getByRole('checkbox', { name: new RegExp(`^${notOffered}`) })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
}

test('a Paladin heals from a pool, smites once for free, and reads the spell that Divine Sense names', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Level').selectOption('5');
  await page.getByLabel('Class', { exact: true }).selectOption('paladin');
  await pickStyle(page, 'Blessed Warrior', 'Sacred Flame', 'Starry Wisp');
  await finishCharacter(page, '5', { cls: 'paladin' });
  for (const name of ['Divine Smite', 'Find Steed', 'Aid', 'Shield of Faith', 'Zone of Truth']) await expect(spell(page, name)).toBeVisible();

  const pool = page.getByLabel('Lay On Hands: Hit Points used', { exact: true });
  await pool.fill('17');
  await expect(panel(page)).toContainText('of 25');
  const smite = page.getByRole('checkbox', { name: /Divine Smite/ });
  await smite.check();
  await page.getByRole('button', { name: 'Short rest' }).click();
  await expect(pool).toHaveValue('17');
  await expect(smite).toBeChecked();
  await page.getByRole('button', { name: 'Long rest' }).click();
  await expect(pool).toHaveValue('0');
  await expect(smite).not.toBeChecked();

  await expect(spell(page, 'Hallow')).toHaveCount(0);
  await page.locator('summary').filter({ hasText: 'Channel Divinity' }).click();
  await page.getByRole('button', { name: 'Read Hallow' }).click();
  await expect(page.getByRole('dialog', { name: 'Hallow' })).toContainText('Level 5 Abjuration');
});

test('a Ranger has marks to spare, two languages more and three skills for Expertise', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Level').selectOption('9');
  await page.getByLabel('Class', { exact: true }).selectOption('ranger');
  await pickStyle(page, 'Druidic Warrior', 'Starry Wisp', 'Sacred Flame');
  await finishCharacter(page, '9', { cls: 'ranger' });
  const marks = page.getByRole('checkbox', { name: /Hunter’s Mark/ });
  await expect(marks).toHaveCount(4);
  await marks.nth(0).check();
  await marks.nth(1).check();
  await page.getByRole('button', { name: 'Long rest' }).click();
  await expect(marks.nth(0)).not.toBeChecked();

  for (const label of ['Deft Explorer: Expertise', 'Deft Explorer: languages', 'Expertise', 'Hunter’s Prey', 'Defensive Tactics']) {
    await expect(page.getByRole('button', { name: new RegExp(`^${label}`) })).toContainText('Change');
  }
  // A Dwarf's 30, and 10 for Roving.
  await expect(page.getByRole('group', { name: 'Speed', exact: true })).toContainText('40 ft');
});
