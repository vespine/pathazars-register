// The species guide by touch: from an idea to a character's sheet.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectToFit, offlineReady } from './helpers';

const STEPS = ['The idea', 'The body', 'What makes it special', 'Look it over'];

for (const [width, height] of [[360, 740], [800, 1280]] as const) {
  test.describe(`by touch at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    /** The step is on screen from its top, with nothing off the side or too small to touch. */
    async function atStep(page: Page, n: number) {
      const heading = page.getByRole('heading', { name: `Step ${n} of 4: ${STEPS[n - 1]}` });
      await expect(heading).toBeInViewport();
      expect(await page.evaluate(() => scrollY)).toBe(0);
      // No text box takes the focus, so the keyboard stays away.
      expect(await page.evaluate(() => document.activeElement!.matches('input, textarea'))).toBe(false);
      await expectToFit(page, `step ${n}`);
    }
    const tap = async (page: Page, name: string) => {
      // Two quick taps in one place are a double tap, which the guide takes for one.
      await page.waitForTimeout(350);
      await page.getByRole('button', { name, exact: true }).tap();
    };
    /** With his thumb on the words, not the small circle. */
    const choose = (page: Page, group: string, name: string) =>
      page.getByRole('group', { name: group }).getByText(name, { exact: true }).tap();
    const have = (page: Page) => page.getByRole('region', { name: 'What you have' }).getByRole('listitem');

    test('make Turnipfolk with the guide, leave half-way, come back offline, and play one', async ({ page, context }) => {
      await page.goto('');
      await offlineReady(page);
      await page.getByRole('link', { name: 'Homebrew' }).tap();
      await expectToFit(page, 'homebrew');
      await tap(page, 'Show me how');
      await atStep(page, 1);
      await page.getByLabel('What is it called?').fill('Turnipfolk');
      await page.getByLabel('What is it like? Say it in your own words').fill('a grumpy vegetable');
      await expect(page.getByRole('button', { name: 'Like a plant' })).toHaveAttribute('aria-pressed', 'true');
      await tap(page, 'Tough');
      await tap(page, 'Next');

      await atStep(page, 2);
      await choose(page, 'How big is it?', 'Small');
      await choose(page, 'What kind of creature is it?', 'Plant');
      await tap(page, 'Next');

      await atStep(page, 3);
      await tap(page, 'Prickly');
      await tap(page, 'Tough as Old Boots');
      await tap(page, 'Sun Eater');
      await expect(have(page)).toHaveCount(3);
      await expectToFit(page, 'three ideas');

      await tap(page, 'My own idea');
      const dialog = page.getByRole('dialog');
      const inDialog = async (where: string) => {
        await expect(dialog).toBeInViewport({ ratio: 1 });
        expect(await dialog.locator('.dialog-content').evaluate((el) => el.scrollWidth <= el.clientWidth), where).toBe(true);
        expect(await page.evaluate(() => document.activeElement!.matches('input, textarea')), where).toBe(false);
        await expectToFit(page, where);
      };
      await inDialog('question 1');
      await page.waitForTimeout(350);
      await dialog.getByRole('button', { name: 'Hurt or stop an enemy' }).tap();
      await inDialog('question 2');
      await dialog.getByLabel('What is it called?').fill('Turnip Toss');
      await dialog.getByRole('button', { name: 'As a Bonus Action, you...' }).tap();
      await expect(dialog.getByLabel('What does it do?')).toBeFocused();
      await page.keyboard.type('throw a turnip. It does 1d6 damage.');
      await page.waitForTimeout(350);
      await dialog.getByRole('button', { name: 'Next' }).tap();
      await inDialog('question 3');
      await page.waitForTimeout(350);
      await expect(dialog.getByRole('radio', { name: 'A few times a day' })).toBeChecked();
      await dialog.getByRole('button', { name: 'Next' }).tap();
      await inDialog('question 4');
      await page.waitForTimeout(350);
      await dialog.getByText('Harder to hit').tap();
      await page.waitForTimeout(350);
      await dialog.getByRole('button', { name: 'Add it' }).tap();
      await expect(dialog).toHaveCount(0);
      await expect(have(page)).toHaveCount(4);
      await tap(page, 'Take off: Sun Eater');
      await expect(have(page)).toHaveCount(3);
      await page.waitForTimeout(600); // saved

      // A double tap on Next goes on by one step.
      const next = (await page.getByRole('button', { name: 'Next' }).boundingBox())!;
      const [x, y] = [next.x + next.width / 2, next.y + next.height / 2];
      await page.touchscreen.tap(x, y);
      await page.touchscreen.tap(x, y);
      await atStep(page, 4);
      await tap(page, 'Back');
      await atStep(page, 3);

      // Away, and back without a connection.
      await context.setOffline(true);
      await page.goto('about:blank');
      await page.goto('#/homebrew');
      await page.getByRole('listitem', { name: 'Turnipfolk' }).getByRole('link', { name: 'Open' }).tap();
      await expectToFit(page, 'form');
      await page.getByRole('link', { name: 'Go through it step by step' }).tap();
      await atStep(page, 1);
      await expect(page.getByLabel('What is it called?')).toHaveValue('Turnipfolk');
      await expect(page.getByRole('button', { name: 'Like a plant' })).toHaveAttribute('aria-pressed', 'true');
      await tap(page, 'Next');
      await atStep(page, 2);
      await expect(page.getByRole('radio', { name: 'Small' })).toBeChecked();
      await expect(page.getByRole('radio', { name: 'Plant' })).toBeChecked();
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await tap(page, 'Next');
      await atStep(page, 3);
      await expect(have(page)).toHaveCount(3);
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      await tap(page, 'Next');
      await atStep(page, 4);

      // The guide's Back, and then the tablet's, each go back one step.
      await tap(page, 'Back');
      await atStep(page, 3);
      await page.goBack();
      await atStep(page, 2);
      await tap(page, 'Next');
      await atStep(page, 3);
      await tap(page, 'Next');
      await atStep(page, 4);
      await expect(page.getByText('You have 3 traits. The included species have 3 to 5.')).toBeVisible();

      await tap(page, 'Make a character with it');
      await expect(page.getByLabel('Species')).toHaveValue(/^hb-/);
      const stat = (name: string) => page.getByRole('group', { name, exact: true });
      await expect(stat('Speed')).toContainText('Size: Small');
      await page.getByLabel('Dexterity score').fill('10');
      await expect(stat('Armour Class')).toContainText('11');
      for (const name of ['Prickly', 'Tough as Old Boots', 'Turnip Toss']) {
        await expect(page.locator('summary', { hasText: name })).toBeVisible();
      }
      // A few times a day is twice at level 1.
      await expect(page.getByRole('group', { name: 'Prickly' }).getByRole('checkbox')).toHaveCount(2);
      await expect(page.getByRole('group', { name: 'Turnip Toss' }).getByRole('checkbox')).toHaveCount(2);
      await expect(page.getByRole('group', { name: 'Tough as Old Boots' })).toHaveCount(0);
    });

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
    async function atTraits(page: Page) {
      await page.goto('#/homebrew');
      await tap(page, 'Show me how');
      await page.getByLabel('What is it like? Say it in your own words').fill('a magical plant');
      await tap(page, 'Next');
      await tap(page, 'Next');
      await atStep(page, 3);
    }
    const names = (page: Page) => have(page).locator('strong').allTextContents();
    const named = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

    test('a double tap is one tap, wherever the second half lands', async ({ page }) => {
      await page.goto('#/homebrew');
      await doubleTap(page, named(page, 'Show me how'));
      await atStep(page, 1);
      await expect(page.locator('.tags [aria-pressed=true]')).toHaveCount(0);
      await doubleTap(page, named(page, 'Next'));
      await atStep(page, 2);
      await expect(page.getByRole('radio', { name: 'Medium' })).toBeChecked();
      await doubleTap(page, page.getByText('More kinds'));
      await expect(page.getByRole('radio', { name: 'Humanoid' })).toBeChecked();

      // A card near the top, with nothing added yet. It stays where his finger is.
      await atTraits(page);
      const card = named(page, 'Grabbing Roots');
      await card.scrollIntoViewIfNeeded();
      const before = (await card.boundingBox())!.y;
      await doubleTap(page, card);
      expect(await names(page)).toEqual(['Grabbing Roots']);
      expect(Math.abs((await card.boundingBox())!.y - before)).toBeLessThan(2);
      await expect(page.getByRole('dialog')).toHaveCount(0);

      const breath = named(page, 'Mighty Breath');
      await doubleTap(page, breath);
      await expect(page.getByRole('dialog')).toHaveCount(1);
      expect(await names(page)).toEqual(['Grabbing Roots']);
      await doubleTap(page, page.getByRole('dialog').getByRole('button', { name: 'Acid' }));
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(await names(page)).toEqual(['Grabbing Roots', 'Mighty Breath']);

      for (const name of ['Talk to Animals', 'Sun Eater']) await tap(page, name);
      await doubleTap(page, named(page, 'Take off: Grabbing Roots'));
      expect(await names(page)).toEqual(['Mighty Breath', 'Talk to Animals', 'Sun Eater']);
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await tap(page, 'My own idea');
      const dialog = page.getByRole('dialog');
      await doubleTap(page, dialog.getByRole('button', { name: 'Move or hide' }));
      await expect(dialog.getByText('Question 2 of 4')).toBeVisible();
      await expect(dialog.getByLabel('What does it do?')).toHaveValue('');
      // Nor does it bring up the keyboard.
      expect(await page.evaluate(() => document.activeElement!.matches('input, textarea'))).toBe(false);
      await doubleTap(page, dialog.getByRole('button', { name: 'Next' }));
      await expect(dialog.getByText('Question 3 of 4')).toBeVisible();
      await doubleTap(page, dialog.getByRole('button', { name: 'Next' }));
      await expect(dialog.getByText('Question 4 of 4')).toBeVisible();
      await doubleTap(page, dialog.getByRole('button', { name: 'Add it' }));
      await expect(dialog).toHaveCount(0);
      expect(await names(page)).toEqual(['Mighty Breath', 'Talk to Animals', 'Sun Eater', 'Not named yet']);
      await expect(page.getByRole('heading', { name: 'Step 3 of 4' })).toBeAttached();

      await tap(page, 'Take off: Not named yet');
      await doubleTap(page, dialog.getByRole('button', { name: 'Take it off' }));
      await expect(dialog).toHaveCount(0);
      expect(await names(page)).toEqual(['Mighty Breath', 'Talk to Animals', 'Sun Eater']);
      await doubleTap(page, named(page, 'Next'));
      await atStep(page, 4);
      // Not even once the guide has gone.
      await doubleTap(page, named(page, 'Make a character with it'));
      await expect(page.getByLabel('Species')).toHaveValue(/^hb-/);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      expect(await page.evaluate(() => document.activeElement!.matches('input, textarea, select'))).toBe(false);
    });

    test('quick taps that are meant all count, and so do folds, cards and words', async ({ page }) => {
      await page.goto('#/homebrew');
      await tap(page, 'Show me how');
      const tags = ['Spooky', 'Tough', 'Magical'].map((name) => named(page, name));
      const places = await Promise.all(tags.map(async (t) => (await t.boundingBox())!));
      if (places.every((b) => b.y + b.height < height - 80)) {
        for (const b of places) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
        for (const t of tags) await expect(t).toHaveAttribute('aria-pressed', 'true');
      }
      const tapEvery380 = async (target: Locator) => {
        await target.scrollIntoViewIfNeeded();
        await page.waitForTimeout(500);
        for (let i = 0; i < 2; i++) {
          const box = (await target.boundingBox())!;
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
          await page.waitForTimeout(380);
        }
      };
      await tapEvery380(named(page, 'Friendly'));
      await expect(named(page, 'Friendly')).toHaveAttribute('aria-pressed', 'false');
      await tapEvery380(named(page, 'Next'));
      await atStep(page, 3);
      // A double tap in his own words still picks out a word.
      await tap(page, 'Back');
      await tap(page, 'Back');
      const words = page.getByLabel('What is it called?');
      await words.fill('Turnipfolk');
      await page.waitForTimeout(350);
      await words.dblclick({ position: { x: 40, y: 20 } });
      expect(await words.evaluate((el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!)).toBe(10);
      await tap(page, 'Next');
      await choose(page, 'How big is it?', 'Small');
      await expect(page.getByRole('radio', { name: 'Small' })).toBeChecked();
      await tap(page, 'Next');
      const fold = page.locator('.what-it-means').first();
      await doubleTap(page, fold.locator('summary'));
      await expect(fold).toHaveAttribute('open');
    });

    test('long and odd words fit on every step', async ({ page }) => {
      const LONG = 'W'.repeat(200);
      await page.goto('#/homebrew');
      await tap(page, 'Show me how');
      await page.getByLabel('What is it called?').fill(LONG);
      await page.getByLabel('What is it like? Say it in your own words').fill(`${LONG} <b>${'🎃'.repeat(40)}</b> spooky`);
      await tap(page, 'Next');
      await atStep(page, 2);
      await tap(page, 'More kinds');
      await expectToFit(page, 'more kinds');
      await tap(page, 'Next');
      await atStep(page, 3);
      await tap(page, 'My own idea');
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('button', { name: 'Something else' }).tap();
      await dialog.getByLabel('What is it called?').fill(LONG);
      await dialog.getByLabel('What does it do?').fill(LONG);
      await dialog.getByRole('button', { name: 'Next' }).tap();
      await expect(dialog.getByText('Question 3 of 4')).toBeVisible();
      await page.waitForTimeout(350);
      await dialog.getByRole('button', { name: 'Next' }).tap();
      await page.waitForTimeout(350);
      await dialog.getByRole('button', { name: 'Add it' }).tap();
      await tap(page, 'More ideas');
      await expectToFit(page, 'more ideas');
      for (const fold of (await page.getByText('What does that mean?').all()).slice(0, 5)) await fold.tap();
      await expectToFit(page, 'folds');
      await tap(page, 'Next');
      await atStep(page, 4);
      await page.locator('.looked-over summary').first().tap();
      await expectToFit(page, 'a trait in full');
    });
  });
}

test('the whole guide works by keyboard', async ({ page }) => {
  await page.goto('#/homebrew');
  const press = async (name: string) => {
    const target = page.getByRole('button', { name, exact: true });
    await target.focus();
    await page.keyboard.press('Enter');
  };
  await press('Show me how');
  await expect(page.getByRole('heading', { name: 'Step 1 of 4: The idea' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('What is it called?')).toBeFocused();
  await page.keyboard.type('Lamplighter');
  await press('Next');
  await expect(page.getByRole('heading', { name: 'Step 2 of 4: The body' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Medium' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('radio', { name: 'Small' })).toBeChecked();
  await press('Next');
  await press('My own idea');
  await press('Move or hide');
  const question = page.getByRole('dialog').getByRole('heading', { name: 'Say it in your own words' });
  await expect(question).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'My own idea' })).toBeFocused();
  await press('Next');
  await expect(page.getByRole('heading', { name: 'Step 4 of 4: Look it over' })).toBeFocused();
});
