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
