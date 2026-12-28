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
  await page.getByLabel('Name', { exact: true }).fill('Thora');
  await page.getByLabel('Level', { exact: true }).selectOption(level);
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
  // One pick may open another choice, so the holes are counted afresh each time.
  while (await holes.count()) {
    const name = (await holes.first().textContent())!;
    await holes.first().click();
    while (await takeable.count()) await takeable.first().click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
  }
}

/** Everything the sheet shows: its words and what is in its fields. */
export const snapshot = (page: Page) =>
  page.locator('.sheet').evaluate((sheet) => ({
    text: (sheet as HTMLElement).innerText,
    fields: [...sheet.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')].map((f) =>
      f instanceof HTMLInputElement && f.type === 'checkbox' ? f.checked : f.value,
    ),
  }));

export const clearDatabase = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('pathazar');
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
  );

/** Loads a backup from a file, on the roll. */
export async function load(page: Page, path: string) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Load a copy (restore)' }).click();
  await (await chooser).setFiles(path);
}

/** Resolves once every file is on the device. */
export const offlineReady = (page: Page) => page.evaluate(async () => void (await navigator.serviceWorker.ready));
