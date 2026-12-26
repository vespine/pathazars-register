import { expect, test, type Page } from '@playwright/test';

async function signTheRegister(page: Page) {
  await page.goto('');
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
}

test('a change made just before the page goes away is still there', async ({ page }) => {
  await signTheRegister(page);
  const name = page.getByLabel('Name');
  // Reloaded at once, well inside the autosave delay.
  for (const next of ['Thora', 'Thorin', 'Thrain', 'Dain']) {
    await name.fill(next);
    await page.reload();
    await expect(name).toHaveValue(next);
  }
});

test('the very first change on a new device survives an immediate reload', async ({ browser }) => {
  // It used to be lost most times, not every time, so one try proves nothing.
  for (let i = 0; i < 12; i++) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signTheRegister(page);
    await page.getByLabel('Name').fill('Thora');
    await page.reload();
    await expect(page.getByLabel('Name')).toHaveValue('Thora');
    await context.close();
  }
});
