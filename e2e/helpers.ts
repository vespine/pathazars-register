import type { Page } from '@playwright/test';

/** Opens the app and starts a new character. */
export async function signTheRegister(page: Page) {
  await page.goto('');
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
}
