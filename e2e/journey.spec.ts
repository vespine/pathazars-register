import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Everything the sheet shows: its words and what is in its fields. */
const snapshot = (page: Page) =>
  page.locator('.sheet').evaluate((sheet) => ({
    text: (sheet as HTMLElement).innerText,
    fields: [...sheet.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select')].map((f) =>
      f instanceof HTMLInputElement && f.type === 'checkbox' ? f.checked : f.value,
    ),
  }));

const clearDatabase = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase('pathazar');
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
      }),
  );

test('build, back up, wipe and restore a level 5 Dwarf Soldier Barbarian', async ({ page }, info) => {
  await page.goto('');
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
  await page.getByLabel('Name').fill('Thora');
  await page.getByLabel('Level').selectOption('5');
  await page.getByLabel('Species').selectOption('dwarf');
  await page.getByLabel('Class', { exact: true }).selectOption('barbarian');
  await page.getByLabel('Background').selectOption('soldier');
  await page.getByRole('button', { name: 'Use standard set' }).click();

  const holes = page.getByRole('region', { name: /Holes in the record/ }).getByRole('button');
  const dialog = page.getByRole('dialog');
  const takeable = dialog.locator(
    'input[type=checkbox]:enabled:not(:checked), .option:last-child input[type=radio]:not(:checked), [aria-label^="Add 1"]:enabled',
  );
  await expect(holes.first()).toBeVisible();
  for (let left = (await holes.count()) - 1; left >= 0; left--) {
    await holes.first().click();
    while (await takeable.count()) await takeable.first().click();
    await dialog.getByRole('button', { name: 'Done' }).click();
    await expect(holes).toHaveCount(left);
  }
  await expect(page.getByText('No holes. I hardly know what to do with myself.')).toBeVisible();
  const built = await snapshot(page);

  await page.reload();
  await expect(page.getByLabel('Name')).toHaveValue('Thora');
  expect(await snapshot(page)).toEqual(built);

  // The browser's Back button goes to the roll.
  await page.goBack();
  const entry = page.getByRole('listitem', { name: 'Thora' });
  await expect(entry).toContainText('Level 5, Dwarf, Barbarian, Soldier');
  await expect(entry).toContainText('No holes in the record');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^pathazar-backup-\d{4}-\d\d-\d\d\.pathazar\.json$/);
  const good = info.outputPath('good.pathazar.json');
  await file.saveAs(good);

  await clearDatabase(page);
  await page.reload();
  await expect(page.getByText('No names in the register yet.')).toBeVisible();

  const load = async (path: string) => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Load a copy (restore)' }).click();
    await (await chooser).setFiles(path);
  };
  await load(good);
  await expect(page.getByRole('status')).toHaveText('1 character loaded.');
  await entry.getByRole('link', { name: 'Open' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Thora');
  expect(await snapshot(page)).toEqual(built);
  await page.getByRole('link', { name: 'Back to the roll' }).click();

  const damaged = info.outputPath('damaged.pathazar.json');
  writeFileSync(damaged, '{"format":"pathazar-backup","version":1,"characters":[{"id":1}],"homebrew":[]}');
  await load(damaged);
  await expect(page.getByRole('alert')).toHaveText("This backup is damaged and can't be read. Nothing was changed.");
  await expect(entry).toBeVisible();

  // The same file can be picked again and again.
  await load(good);
  await expect(dialog.getByRole('button', { name: 'Replace' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Keep both' }).click();
  await expect(page.getByRole('listitem', { name: 'Thora' })).toHaveCount(2);
  await load(good);
  await dialog.getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByRole('status')).toHaveText('1 character loaded.');
  await expect(page.getByRole('listitem', { name: 'Thora' })).toHaveCount(2);
});
