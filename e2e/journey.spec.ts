import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { clearDatabase, finishCharacter, load, signTheRegister, snapshot } from './helpers';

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

  await load(page, good);
  await expect(page.getByRole('status')).toHaveText('1 character loaded.');
  await entry.getByRole('link', { name: 'Open' }).click();
  await expect(page.getByLabel('Name')).toHaveValue('Thora');
  expect(await snapshot(page)).toEqual(built);
  await page.getByRole('link', { name: 'Back to the roll' }).click();

  const damaged = info.outputPath('damaged.pathazar.json');
  writeFileSync(damaged, '{"format":"pathazar-backup","version":1,"characters":[{"id":1}],"homebrew":[]}');
  await load(page, damaged);
  await expect(page.getByRole('alert')).toHaveText("This backup is damaged and can't be read. Nothing was changed.");
  await expect(entry).toBeVisible();

  // The same file can be picked again and again.
  await load(page, good);
  await expect(page.getByRole('status')).toHaveText('Everything in this file is already here. Nothing was changed.');
  await entry.getByRole('link', { name: 'Open' }).click();
  await page.getByLabel('Name').fill('Thorin');
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await expect(page.getByRole('listitem', { name: 'Thorin' })).toBeVisible();
  await load(page, good);
  await expect(dialog.getByRole('button', { name: 'Replace' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Keep both' }).click();
  await expect(page.getByRole('listitem', { name: /^Thor(a|in)$/ })).toHaveCount(2);
  await load(page, good);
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
