import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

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
  await signTheRegister(page);
  await finishCharacter(page, '5');
  const dialog = page.getByRole('dialog');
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

  await expect(page.getByText("You haven't made a full backup yet.")).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).click();
  const file = await download;
  await expect(page.getByRole('status')).toHaveText('Check that the file is in your Downloads.');
  expect(file.suggestedFilename()).toMatch(/^pathazar-backup-\d{4}-\d\d-\d\d\.pathazar\.json$/);
  const good = info.outputPath('good.pathazar.json');
  await file.saveAs(good);

  // The date of the backup is kept.
  await page.reload();
  await expect(entry).toBeVisible();
  await expect(page.getByText(/full backup/)).toHaveCount(0);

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
  await expect(page.getByRole('status')).toHaveText('Everything in this file is already here. Nothing was changed.');
  await entry.getByRole('link', { name: 'Open' }).click();
  await page.getByLabel('Name').fill('Thorin');
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await expect(page.getByRole('listitem', { name: 'Thorin' })).toBeVisible();
  await load(good);
  await expect(dialog.getByRole('button', { name: 'Replace' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Keep both' }).click();
  await expect(page.getByRole('listitem', { name: /^Thor(a|in)$/ })).toHaveCount(2);
  await load(good);
  await dialog.getByRole('button', { name: 'Replace' }).click();
  await expect(page.getByRole('status')).toHaveText('1 character loaded.');
  await expect(page.getByRole('listitem', { name: 'Thora' })).toHaveCount(2);
});

test('each level of an Elven Lineage is on a line of its own in the picker', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 1280 });
  await signTheRegister(page);
  await page.getByLabel('Species').selectOption('elf');
  await page.getByRole('button', { name: /^Elven Lineage(?! spell)/ }).click();
  const text = page.getByRole('dialog').locator('.option', { hasText: 'Wood Elf' }).locator('small');
  // The words as they are laid out, so a line only ends here if it does on the screen.
  expect((await text.innerText()).split('\n')).toEqual([
    'Level 1: Your Speed increases to 35 feet. You also know the Druidcraft cantrip.',
    'Level 3: Longstrider',
    'Level 5: Pass without Trace',
  ]);
});
