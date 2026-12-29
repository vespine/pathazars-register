import { expect, test, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const panel = (page: Page) => page.getByRole('region', { name: 'Spells' });
const holes = (page: Page) => page.getByRole('region', { name: /Holes in the record/ });
const dialog = (page: Page) => page.getByRole('dialog');

async function done(page: Page) {
  await dialog(page).getByRole('button', { name: 'Done' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
}

test('a Warlock picks invocations that ask for others, for a cantrip, and for a level', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Level').selectOption('5');
  await page.getByLabel('Class', { exact: true }).selectOption('warlock');
  await holes(page).getByRole('button', { name: /^Eldritch Invocations/ }).click();
  const invocation = (name: string) => dialog(page).getByRole('checkbox', { name: new RegExp(`^${name}`) });

  // Those for later are out of the way until he looks.
  await expect(dialog(page)).toContainText('An invocation is a secret from your patron');
  await expect(invocation('Witch Sight')).toHaveCount(0);
  await dialog(page).getByText(/^From a higher level/).click();
  await expect(invocation('Witch Sight')).toBeDisabled();

  await expect(invocation('Thirsting Blade')).toBeDisabled();
  await invocation('Pact of the Blade').check();
  await invocation('Thirsting Blade').check();
  await dialog(page).getByRole('button', { name: 'Add 1 to Agonizing Blast' }).click();
  await invocation('Pact of the Blade').uncheck();
  await expect(invocation('Thirsting Blade')).not.toBeChecked();
  await invocation('Pact of the Blade').check();
  await expect(invocation('Thirsting Blade')).toBeChecked();
  await done(page);

  // It waits for a cantrip that deals damage.
  const blast = () => holes(page).getByRole('button', { name: 'Agonizing Blast cantrip' }).click();
  await blast();
  await expect(dialog(page)).toContainText('Choose the other spells first.');
  await done(page);
  await holes(page).getByRole('button', { name: /^Warlock cantrips/ }).click();
  for (const name of ['Eldritch Blast', 'Mage Hand']) await dialog(page).getByRole('checkbox', { name }).check();
  await done(page);
  await blast();
  await expect(dialog(page).getByRole('checkbox')).toHaveCount(1);
  await dialog(page).getByRole('checkbox', { name: 'Eldritch Blast' }).check();
  await done(page);
  await expect(panel(page)).toContainText('Agonizing Blast cantrip: Eldritch Blast');
});

test('a finished Warlock has two slots of one level, back after a Short Rest', async ({ page }) => {
  await signTheRegister(page);
  await finishCharacter(page, '5', { cls: 'warlock' });
  const slots = panel(page).getByRole('checkbox', { name: /slot \d spent$/ });
  await expect(slots).toHaveCount(2);
  await expect(panel(page)).toContainText('Use a level 3 slot.');
  await slots.first().check();
  const cunning = panel(page).getByRole('group', { name: 'Magical Cunning' }).getByRole('checkbox');
  await cunning.check();
  await page.getByRole('button', { name: 'Short rest' }).click();
  await expect(slots.first()).not.toBeChecked();
  await expect(cunning).toBeChecked();
  await page.getByRole('button', { name: 'Long rest' }).click();
  await expect(cunning).not.toBeChecked();
});
