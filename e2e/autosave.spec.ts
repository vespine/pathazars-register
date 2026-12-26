import { expect, test } from '@playwright/test';

test('a change made just before the page goes away is still there', async ({ page }) => {
  await page.goto('');
  const name = page.getByLabel('Name');
  await name.fill('Thora');
  await expect.poll(async () => {
    await page.waitForTimeout(400);
    await page.reload();
    return name.inputValue();
  }).toBe('Thora');

  // Reloaded at once, well inside the autosave delay.
  for (const next of ['Thorin', 'Thrain', 'Dain']) {
    await name.fill(next);
    await page.reload();
    await expect(name).toHaveValue(next);
  }
});
