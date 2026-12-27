import { expect, type Page } from '@playwright/test';

/** Opens the app and starts a new character, whose sheet opens once it has been saved. */
export async function signTheRegister(page: Page) {
  await page.goto('');
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
  await expect(page.getByRole('heading', { name: /^Character sheet:/ })).toBeAttached();
}

/** Fills in a Dwarf Soldier Barbarian called Thora, unless told otherwise, and every choice, on a new sheet. */
export async function finishCharacter(
  page: Page,
  level: string,
  { species = 'dwarf', background = 'soldier', cls = 'barbarian' } = {},
) {
  await page.getByLabel('Name').fill('Thora');
  await page.getByLabel('Level').selectOption(level);
  await page.getByLabel('Species').selectOption(species);
  await page.getByLabel('Class', { exact: true }).selectOption(cls);
  await page.getByLabel('Background').selectOption(background);
  await page.getByRole('button', { name: 'Use standard set' }).click();

  const holes = page.getByRole('region', { name: /Holes in the record/ }).getByRole('button');
  const dialog = page.getByRole('dialog');
  // Every option that can still be taken: tick boxes, the last radio button not greyed out, or a plus button.
  const takeable = dialog.locator(
    [
      'input[type=checkbox]:enabled:not(:checked)',
      '.option:not(:has(~ .option input[type=radio]:enabled)) input[type=radio]:enabled:not(:checked)',
      '[aria-label^="Add 1"]:enabled',
    ].join(', '),
  );
  await expect(holes.first()).toBeVisible();
  for (let left = (await holes.count()) - 1; left >= 0; left--) {
    await holes.first().click();
    while (await takeable.count()) await takeable.first().click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(holes).toHaveCount(left);
  }
}
