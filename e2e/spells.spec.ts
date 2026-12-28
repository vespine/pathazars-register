import { expect, test, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const SIZES = [
  { width: 800, height: 1280 },
  { width: 1280, height: 800 },
  { width: 360, height: 740 },
];

/** Anything to touch in here that is smaller than a finger needs. A tick box counts with its label. */
const tooSmall = (page: Page, inside: string) =>
  page.locator(inside).evaluate((area) =>
    [...area.querySelectorAll('button, input, summary')]
      .map((el) => ({ el, box: (el.closest('label') ?? el).getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 44 || box.height < 44))
      .map(({ el, box }) => `${el.outerHTML.slice(0, 80)}: ${box.width} x ${box.height}`),
  );
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe('an Elf’s spells', () => {
  for (const viewport of SIZES) {
    test(`fit at ${viewport.width} wide`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await signTheRegister(page);
      await finishCharacter(page, '5', { species: 'elf' });
      const panel = page.getByRole('region', { name: 'Spells' });
      await expect(panel.locator('.spell-row')).toHaveCount(3);
      expect(await overflow(page)).toBe(0);
      expect(await tooSmall(page, '.spells')).toEqual([]);

      await panel.locator('.spell-row').last().click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('Casting time')).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
      expect(await tooSmall(page, 'dialog')).toEqual([]);
      expect(await dialog.locator('.dialog-content').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
      await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(panel.locator('.spell-row').last()).toBeFocused();
    });
  }

  test('are cast once without a slot, until a Long Rest', async ({ page }) => {
    await signTheRegister(page);
    await finishCharacter(page, '5', { species: 'elf' });
    const free = page.getByRole('region', { name: 'Spells' }).getByRole('checkbox').first();
    await free.check();
    await page.waitForTimeout(600);
    await page.reload();
    await expect(free).toBeChecked();
    await page.getByRole('button', { name: 'Short rest' }).click();
    await expect(free).toBeChecked();
    await page.getByRole('button', { name: 'Long rest' }).click();
    await expect(free).not.toBeChecked();
  });
});
