import { expect, test, type Page } from '@playwright/test';
import { signTheRegister, stock } from './helpers';

/** Playwright shows every page at once, so the browser never says that he has come back to one. */
const comeBack = async (page: Page) => {
  await page.bringToFront();
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
  });
};
const saved = (page: Page) => page.waitForTimeout(600);

test('a window left open does not undo what was done in another', async ({ page, context }) => {
  await signTheRegister(page);
  await page.getByLabel('Name').fill('Thora');
  await page.getByLabel('Class', { exact: true }).selectOption('barbarian');
  await saved(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel('Level').selectOption('5');
  await saved(other);

  await expect(page.getByLabel('Level')).toHaveValue('1');
  await comeBack(page);
  await expect(page.getByLabel('Level')).toHaveValue('5');
  await page.getByLabel('Use 1 spent').check();
  await saved(page);
  for (const window of [page, other]) {
    await window.reload();
    await expect(window.getByLabel('Level')).toHaveValue('5');
    await expect(window.getByLabel('Use 1 spent')).toBeChecked();
  }
});

test('a character deleted in another window is not brought back', async ({ page, context }) => {
  await signTheRegister(page);
  await page.getByLabel('Name').fill('Thora');
  await saved(page);
  const other = await context.newPage();
  await other.goto('');
  const entry = other.getByRole('listitem', { name: 'Thora' });
  await other.getByRole('button', { name: 'More for Thora' }).click();
  await other.getByRole('button', { name: /^Strike/ }).click();
  await other.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(entry).toHaveCount(0);

  await comeBack(page);
  await expect(page.getByRole('heading', { name: "That character isn't here." })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await expect(page.getByText('No names in the register yet.')).toBeVisible();
});

test('a monster left open in one window does not undo the secret written in another', async ({ page, context }) => {
  const AT = '2026-01-01T00:00:00.000Z';
  const lid = {
    schemaVersion: 1, id: 'mon-lid', createdAt: AT, updatedAt: AT, name: 'Mister Lid', look: '', pitch: '', secret: { truth: '', tell: '', wants: '' },
    size: 'Medium', type: 'Construct', danger: '2', nudges: { tough: 0, hits: 0, armor: 0 }, own: {}, speeds: { walk: 30 },
    shrugsOff: { resists: [], immune: [], hates: [], conditions: [] }, skills: [], senses: '', languages: '', traits: [], actions: [],
    bonusActions: [], reactions: [],
  };
  await stock(page, '#/m/mon-lid/form', [lid]);
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel('What it really is').fill('Not a chest.');
  await saved(other);

  await expect(page.getByLabel('What it really is')).toHaveValue('');
  await comeBack(page);
  await expect(page.getByLabel('What it really is')).toHaveValue('Not a chest.');
  await page.getByLabel('What it wants').fill('Your lunch.');
  await saved(page);
  for (const window of [page, other]) {
    await window.reload();
    await expect(window.getByLabel('What it really is')).toHaveValue('Not a chest.');
    await expect(window.getByLabel('What it wants')).toHaveValue('Your lunch.');
  }
});
