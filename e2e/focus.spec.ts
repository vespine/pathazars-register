import { expect, test, type Page } from '@playwright/test';

async function signTheRegister(page: Page) {
  await page.goto('');
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
}

test('filling a hole moves the focus to the next one, then to the heading', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Name').fill('Thora');
  await page.getByLabel('Species').selectOption('dwarf');
  await page.getByLabel('Class', { exact: true }).selectOption('barbarian');
  await page.getByLabel('Background').selectOption('soldier');
  await page.getByRole('button', { name: 'Use standard set' }).click();

  const holes = page.getByRole('region', { name: /Holes in the record/ }).getByRole('button');
  const dialog = page.getByRole('dialog');
  // Every option that can still be taken: tick boxes, the last radio button, or a plus button.
  const takeable = dialog.locator(
    'input[type=checkbox]:enabled:not(:checked), .option:last-child input[type=radio]:not(:checked), [aria-label^="Add 1"]:enabled',
  );
  await expect(holes.first()).toBeVisible();
  const total = await holes.count();
  expect(total).toBeGreaterThan(3);

  for (let left = total - 1; left >= 0; left--) {
    await holes.first().click();
    while (await takeable.count()) await takeable.first().click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(dialog).toBeHidden();
    await expect(holes).toHaveCount(left);
    if (left > 0) await expect(holes.first()).toBeFocused();
  }
  await expect(page.getByRole('heading', { name: 'Holes in the record' })).toBeFocused();
});

test('closing a half-finished choice returns to its hole', async ({ page }) => {
  await signTheRegister(page);
  await page.getByRole('button', { name: /Languages/ }).click();
  await page.getByLabel('Dwarvish').check();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Languages: 1 more' })).toBeFocused();
});
