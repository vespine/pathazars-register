import { expect, test, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const printButton = (page: Page) => page.getByRole('button', { name: 'Print or save as PDF' });

/** Page count and page size in points, read from the PDF itself. */
async function pdf(page: Page) {
  const text = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  const box = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(text)!;
  return {
    pages: text.match(/\/Type\s*\/Page\b/g)!.length,
    width: Number(box[1]),
    height: Number(box[2]),
  };
}

test('a complete level 5 character is an A4 PDF of 2 to 4 pages', async ({ page }) => {
  await signTheRegister(page);
  await finishCharacter(page, '5');
  const { pages, width, height } = await pdf(page);
  expect(pages).toBeGreaterThanOrEqual(2);
  expect(pages).toBeLessThanOrEqual(4);
  expect(Math.abs(width - 595)).toBeLessThan(2);
  expect(Math.abs(height - 842)).toBeLessThan(2);
});

test('notes never add a page to a low level or blank character', async ({ page }) => {
  await signTheRegister(page);
  expect((await pdf(page)).pages).toBe(1);
  await finishCharacter(page, '1');
  expect((await pdf(page)).pages).toBe(2);
});

test('only the paper copy is printed, even with a picker open', async ({ page }) => {
  await signTheRegister(page);
  const paper = page.locator('.print-sheet');
  await expect(paper).toBeHidden();
  await page.getByRole('button', { name: /Languages/ }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(paper).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('button:visible, a:visible, input:visible, .banner:visible')).toHaveCount(0);
});

test('a long name with no spaces stays on the page', async ({ page }) => {
  await signTheRegister(page);
  await page.getByLabel('Name').fill('W'.repeat(60));
  await page.emulateMedia({ media: 'print' });
  // The width of A4 between its margins.
  await page.setViewportSize({ width: 703, height: 1032 });
  await expect(page.locator('.print-sheet').getByText('W'.repeat(60))).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(703);
  const overflowing = await page
    .locator('.print-sheet *')
    .evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > 703).length);
  expect(overflowing).toBe(0);
});

test('the button opens the print screen once', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { calls: number };
    w.calls = 0;
    window.print = () => void w.calls++;
  });
  await signTheRegister(page);
  await printButton(page).click();
  expect(await page.evaluate(() => (window as unknown as { calls: number }).calls)).toBe(1);
});
