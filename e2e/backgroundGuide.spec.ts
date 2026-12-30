// The background guide by touch: from an old life to a character's sheet.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectToFit, offlineReady } from './helpers';

const STEPS = ['The story', 'What they got good at', 'What it made of them', 'What they packed', 'Look it over'];
const NAME = 'What were they, before they went adventuring?';
const WORDS = 'What was that like? Say it in your own words';
const KEEPSAKE = 'One thing that only they would have';
const START = 'Show me how (background)';

const named = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const picked = (page: Page, region: string) => page.getByRole('region', { name: region }).getByRole('listitem').locator('strong').allTextContents();

for (const [width, height] of [[360, 740], [800, 1280]] as const) {
  test.describe(`by touch at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    /** The step is on screen from its top, with nothing off the side or too small to touch. */
    async function atStep(page: Page, n: number) {
      await expect(page.getByRole('heading', { name: `Step ${n} of 5: ${STEPS[n - 1]}` })).toBeInViewport();
      expect(await page.evaluate(() => scrollY)).toBe(0);
      // No text box takes the focus, so the keyboard stays away.
      expect(await page.evaluate(() => document.activeElement!.matches('input, textarea'))).toBe(false);
      await expectToFit(page, `step ${n}`);
    }
    const tap = async (page: Page, name: string) => {
      // Two quick taps in one place are a double tap, which the guide takes for one.
      await page.waitForTimeout(350);
      await named(page, name).tap();
    };
    /** Twice in the same place, 130 ms apart, whatever is there by then. */
    async function doubleTap(page: Page, target: Locator) {
      await target.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      const box = (await target.boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(130);
      await page.touchscreen.tap(x, y);
      await page.waitForTimeout(500);
    }
    /** Still where it was, or only pushed down as the page is too short to scroll that far. */
    async function expectHeld(page: Page, target: Locator, before: number) {
      const moved = (await target.boundingBox())!.y - before;
      const atEnd = await page.evaluate(() => Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight);
      expect(moved).toBeGreaterThan(-2);
      if (!atEnd) expect(moved).toBeLessThan(2);
    }

    test('make Lamplighter offline, from the first tap to a character’s sheet', async ({ page, context }) => {
      await page.goto('');
      await offlineReady(page);
      await context.setOffline(true);
      await page.getByRole('link', { name: 'Homebrew' }).tap();
      await expectToFit(page, 'homebrew');
      await tap(page, START);
      await atStep(page, 1);
      await page.getByLabel(NAME).fill('Lamplighter');
      await page.getByLabel(WORDS).fill('up ladders all night, and she sold secrets');
      await expect(named(page, 'Books and secrets')).toHaveAttribute('aria-pressed', 'true');
      await tap(page, 'Making things');
      await tap(page, 'Next');

      await atStep(page, 2);
      await tap(page, 'History');
      await tap(page, 'More skills');
      await tap(page, 'Acrobatics');
      expect(await picked(page, 'Pick 2 skills')).toEqual(['Acrobatics', 'History']);
      await tap(page, 'Tinker’s Tools');
      expect(await picked(page, 'Pick a tool they used')).toEqual(['Tinker’s Tools']);
      await tap(page, 'More tools');
      await expectToFit(page, 'every skill and tool');
      await tap(page, 'Next');

      await atStep(page, 3);
      for (const name of ['Dexterity', 'Constitution', 'Charisma', 'Alert']) await tap(page, name);
      await expectToFit(page, 'abilities and a knack');
      await tap(page, 'Next');

      await atStep(page, 4);
      await tap(page, 'More things');
      for (const name of ['Hooded Lantern', 'Oil (10 flasks)', 'Rope']) await tap(page, name);
      // Playwright won't tap what is marked as disabled, but he will.
      await page.waitForTimeout(350);
      await named(page, 'Tinker’s Tools').tap({ force: true });
      await expect(named(page, 'Tinker’s Tools')).toContainText('That costs 50 GP, and you have 43 GP left.');
      await page.getByLabel(KEEPSAKE).fill('a very long match');
      await expect(page.getByText('43 GP left', { exact: true })).toBeInViewport();
      await expectToFit(page, 'a full pack');
      await tap(page, 'Next');

      await atStep(page, 5);
      await expect(page.locator('.remark.fine')).toHaveCount(5);
      for (const words of [
        'Acrobatics, History', 'Tinker’s Tools', 'Dexterity, Constitution, Charisma',
        'Hooded Lantern, Oil (10 flasks), Rope, a very long match, 43 GP; or 50 GP',
      ]) await expect(page.locator('.looked-over').getByText(words, { exact: true })).toBeInViewport({ ratio: 1 });
      await page.goBack();
      await atStep(page, 4);
      expect(await picked(page, 'In the pack')).toEqual(['Hooded Lantern', 'Oil (10 flasks)', 'Rope']);
      await tap(page, 'Next');
      await atStep(page, 5);

      await tap(page, 'Make a character with it');
      await expect(page.getByLabel('Background')).toHaveValue(/^hb-/);
      for (const name of ['Acrobatics', 'History']) {
        await expect(page.getByRole('region', { name: 'Skills' }).getByRole('listitem').filter({ hasText: name })).toContainText('proficient');
      }
      await expect(page.getByRole('region', { name: 'Equipment and training' })).toContainText('Tinker’s Tools');
      await expect(page.locator('summary', { hasText: 'Alert' })).toBeVisible();
      const holes = page.getByRole('region', { name: /Holes in the record/ });
      const dialog = page.getByRole('dialog');
      await holes.getByRole('button', { name: 'Lamplighter ability scores: choose 3' }).tap();
      for (const name of ['Dexterity', 'Constitution', 'Charisma']) await expect(dialog.getByText(name, { exact: true })).toBeVisible();
      await dialog.getByRole('button', { name: 'Done' }).tap();
      await holes.getByRole('button', { name: 'Lamplighter starting equipment' }).tap();
      await expect(dialog).toContainText('50 GP');
      await dialog.getByText('Hooded Lantern, Oil (10 flasks), Rope, a very long match, 43 GP').tap();
    });

    test('a double tap is one tap, a third skill is refused, and a card stays under his finger', async ({ page }) => {
      await page.goto('#/homebrew');
      await doubleTap(page, named(page, START));
      await atStep(page, 1);
      await expect(page.locator('.tags [aria-pressed=true]')).toHaveCount(0);
      await page.getByLabel(NAME).fill('Thief');
      await doubleTap(page, named(page, 'Next'));
      await atStep(page, 2);
      for (const name of ['Stealth', 'Deception']) {
        const card = named(page, name);
        await card.scrollIntoViewIfNeeded();
        const before = (await card.boundingBox())!.y;
        await doubleTap(page, card);
        await expectHeld(page, card, before);
      }
      expect(await picked(page, 'Pick 2 skills')).toEqual(['Deception', 'Stealth']);
      await doubleTap(page, named(page, 'Acrobatics'));
      await expect(named(page, 'Acrobatics')).toContainText('That is 2 skills. Take one off to swap it.');
      await doubleTap(page, named(page, 'Take off: Deception'));
      expect(await picked(page, 'Pick 2 skills')).toEqual(['Stealth']);

      // The box doesn't jump as what he types is listed above it.
      const own = page.getByLabel('Or write in a tool of your own');
      await own.scrollIntoViewIfNeeded();
      await own.tap();
      const at = (await own.boundingBox())!.y;
      await page.keyboard.type('Long Pole');
      expect(await picked(page, 'Pick a tool they used')).toEqual(['Long Pole']);
      await expectHeld(page, own, at);

      await doubleTap(page, named(page, 'Next'));
      await atStep(page, 3);
      await doubleTap(page, named(page, 'Alert'));
      expect(await picked(page, 'Pick a special knack')).toEqual(['Alert']);
      await doubleTap(page, named(page, 'Next'));
      await atStep(page, 4);
      const dagger = named(page, 'Dagger');
      await dagger.scrollIntoViewIfNeeded();
      const before = (await dagger.boundingBox())!.y;
      await doubleTap(page, dagger);
      expect(await picked(page, 'In the pack')).toEqual(['Dagger']);
      await expectHeld(page, dagger, before);
      await doubleTap(page, named(page, 'Put back: Dagger'));
      await expect(page.getByRole('region', { name: 'In the pack' })).toHaveCount(0);
    });

    test('long and odd words fit on every step', async ({ page }) => {
      const LONG = 'W'.repeat(200);
      await page.goto('#/homebrew');
      await tap(page, START);
      await page.getByLabel(NAME).fill(LONG);
      await page.getByLabel(WORDS).fill(`${LONG} <b>${'🎃'.repeat(40)}</b> thief`);
      await tap(page, 'Next');
      await atStep(page, 2);
      await page.getByLabel('Or write in a tool of your own').fill(LONG);
      await expectToFit(page, 'a long tool');
      await tap(page, 'Next');
      await atStep(page, 3);
      for (const fold of (await page.getByText('What does that mean?').all()).slice(0, 2)) await fold.tap();
      await expectToFit(page, 'folds');
      await tap(page, 'Next');
      await atStep(page, 4);
      await page.getByLabel(KEEPSAKE).fill(LONG);
      await tap(page, 'More things');
      await expectToFit(page, 'the whole shop');
      await tap(page, 'Next');
      await atStep(page, 5);
      await tap(page, 'Back');
      await page.getByRole('link', { name: 'Open the whole form' }).tap();
      await page.getByLabel('Choice A', { exact: true }).fill(`${LONG}, 90 GP`);
      await expectToFit(page, 'form');
      await page.getByRole('link', { name: 'Go through it step by step' }).tap();
      await atStep(page, 1);
      for (const n of [2, 3, 4]) {
        await tap(page, 'Next');
        await atStep(page, n);
      }
      await expect(page.getByLabel('What they packed')).toHaveValue(`${LONG}, 90 GP`);
      await tap(page, 'Use the shop instead');
      await page.waitForTimeout(350);
      await page.getByRole('dialog').getByRole('button', { name: 'Use the shop' }).tap();
      await expect(page.getByRole('heading', { name: 'The shop' })).toBeVisible();
    });
  });
}

test('the whole guide works by keyboard', async ({ page }) => {
  await page.goto('#/homebrew');
  const press = async (name: string) => {
    await named(page, name).focus();
    await page.keyboard.press('Enter');
  };
  const atStep = (n: number) => expect(page.getByRole('heading', { name: `Step ${n} of 5: ${STEPS[n - 1]}` })).toBeFocused();
  await press(START);
  await atStep(1);
  await page.keyboard.press('Tab');
  await page.keyboard.type('Thief');
  await press('Next');
  await atStep(2);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.locator('.card[aria-pressed=true]')).toHaveCount(2);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('.card:focus')).toContainText('That is 2 skills.');
  await press('Next');
  await atStep(3);
  await press('Alert');
  await press('Take off: Alert');
  await expect(named(page, 'My own idea')).toBeFocused();
  await press('Next');
  await atStep(4);
  await press('Dagger');
  await press('Put back: Dagger');
  await expect(page.locator('.card').first()).toBeFocused();
  await press('Next');
  await atStep(5);
});
