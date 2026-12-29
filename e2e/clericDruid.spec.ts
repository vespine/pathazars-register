import { expect, test, type Locator, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const spell = (page: Page, name: string) =>
  page.getByRole('region', { name: 'Spells' }).getByRole('button', { name: new RegExp(`^${name}`) });
const spent = (uses: Locator) => uses.getByRole('checkbox', { checked: true });

/** Spends both uses, and takes a Short Rest, then a Long one. */
async function expectOneBackThenAll(page: Page, uses: Locator) {
  const boxes = uses.getByRole('checkbox');
  await expect(boxes).toHaveCount(2);
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.getByRole('button', { name: 'Short rest' }).click();
  await expect(spent(uses)).toHaveCount(1);
  await page.getByRole('button', { name: 'Long rest' }).click();
  await expect(spent(uses)).toHaveCount(0);
}

test('a Cleric picks an order, has the spells of the domain, and channels divinity', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Level').selectOption('3');
  await page.getByLabel('Class', { exact: true }).selectOption('cleric');
  await page.getByRole('button', { name: /^Divine Order/ }).click();
  await page.getByRole('dialog').getByRole('radio', { name: /^Thaumaturge/ }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: /^Thaumaturge cantrip/ }).first()).toBeVisible();

  await finishCharacter(page, '3', { cls: 'cleric' });
  await expect(page.getByRole('button', { name: /^Thaumaturge cantrip/ })).toContainText('Change');
  for (const name of ['Aid', 'Bless', 'Cure Wounds', 'Lesser Restoration']) await expect(spell(page, name)).toBeVisible();
  await expectOneBackThenAll(page, page.getByRole('group', { name: 'Channel Divinity' }));
});

test('a Druid picks beasts of the right rating, and a new land after a night’s rest', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Level').selectOption('3');
  await page.getByLabel('Class', { exact: true }).selectOption('druid');
  await page.getByRole('button', { name: /^Known Forms/ }).click();
  const dialog = page.getByRole('dialog');
  for (const name of ['Rat', 'Riding Horse', 'Spider', 'Wolf']) {
    await dialog.getByRole('checkbox', { name: new RegExp(`^${name}`) }).check();
  }
  await expect(dialog.getByText('CR is Challenge Rating: how tough the beast is.')).toHaveCount(1);
  await dialog.getByText(/^From a higher level/).click();
  await expect(dialog.getByRole('checkbox', { name: /^Lion.*From level 8/ })).toBeDisabled();
  await expect(dialog.getByRole('checkbox', { name: /^Warhorse.*From level 4/ })).toBeDisabled();
  await expect(dialog.getByRole('checkbox', { name: /^Owl.*From level 8/ })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Done' }).click();

  await finishCharacter(page, '3', { cls: 'druid' });
  await expectOneBackThenAll(page, page.getByRole('group', { name: 'Wild Shape' }));

  const row = (label: string) => page.getByRole('button', { name: new RegExp(`^${label}`) });
  const others = ['Known Forms', 'Druid cantrips', 'Prepared Druid spells', 'Primal Order'];
  const before = await Promise.all(others.map((label) => row(label).textContent()));
  await expect(spell(page, 'Web')).toBeVisible();
  await row('Type of land').click();
  // He can read what a land gives without choosing it.
  await dialog.getByText('Read its spells: Arid Land').click();
  await dialog.getByRole('button', { name: 'Read Fireball' }).click();
  await expect(page.getByRole('dialog', { name: 'Fireball' })).toContainText('8d6 Fire damage');
  await page.getByRole('dialog', { name: 'Fireball' }).getByRole('button', { name: 'Close' }).click();
  await expect(dialog.getByRole('button', { name: 'Read Fireball' })).toBeFocused();
  await expect(dialog.getByRole('radio', { name: /^Tropical Land/ })).toBeChecked();
  await dialog.getByRole('radio', { name: /^Arid Land/ }).check();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(spell(page, 'Web')).toHaveCount(0);
  for (const name of ['Blur', 'Burning Hands', 'Fire Bolt', 'Speak with Animals']) await expect(spell(page, name)).toBeVisible();
  expect(await Promise.all(others.map((label) => row(label).textContent()))).toEqual(before);

  // Wild Companion casts a spell that isn't one of his own.
  await expect(spell(page, 'Find Familiar')).toHaveCount(0);
  await page.getByText('Wild Companion', { exact: true }).click();
  await page.getByRole('button', { name: 'Read Find Familiar' }).click();
  await expect(page.getByRole('dialog', { name: 'Find Familiar' })).toContainText('Level 1 Conjuration');
});
