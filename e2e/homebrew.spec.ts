import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { finishCharacter, signTheRegister } from './helpers';

const stat = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const ticks = (page: Page) => page.getByRole('group', { name: 'Rooted' }).getByRole('checkbox');

/** As "Clear browsing data" does. The app is left first, so that nothing of it is still running. */
async function clearEverything(page: Page, context: BrowserContext) {
  const origin = new URL(page.url()).origin;
  await page.goto('about:blank');
  const browser = await context.newCDPSession(page);
  await browser.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });
  await page.goto('');
}

/** Nothing is off the side of the screen, or too small to touch. */
async function expectToFit(page: Page, where: string) {
  const small = await page.evaluate(() => {
    const controls = 'main button, main a.button, main a.make-own, main .note a, main select, main textarea, main input:not([type=checkbox], [type=radio]), main label:has(input)';
    return [...document.querySelectorAll(controls)]
      .filter((el) => el.checkVisibility())
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.height < 44 || box.width < 44 || box.right > innerWidth)
      .map(({ el, box }) => `${el.outerHTML.slice(0, 100)} ${box.width}x${box.height}`);
  });
  expect(small, where).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where).toBe(true);
}

/** Nothing to tap lies over anything else to tap. The words of a hint may be crossed, as they do nothing. */
async function expectApart(page: Page, where: string) {
  const over = await page.evaluate(() => {
    const all = [...document.querySelectorAll('main :is(button, select, textarea, input, a.button, label:has(input))')]
      .filter((el) => el.checkVisibility())
      .map((el) => ({ el, box: el.getBoundingClientRect() }));
    return all
      .filter(({ el }) => el.matches('.see-examples'))
      .flatMap(({ el, box }) =>
        all
          .filter((o) => o.el !== el && o.box.left < box.right - 1 && box.left < o.box.right - 1 && o.box.top < box.bottom - 1 && box.top < o.box.bottom - 1)
          .map((o) => `${el.textContent} over ${o.el.outerHTML.slice(0, 80)}`),
      );
  });
  expect(over, where).toEqual([]);
}

/** The Turnipfolk on Bram's sheet: 10, 3 for Dexterity, and 1 for the bark. */
async function expectTurnipfolk(page: Page) {
  await expect(page.getByLabel('Species')).toHaveValue(/^hb-/);
  await expect(stat(page, 'Speed')).toContainText('25 ft');
  await expect(stat(page, 'Speed')).toContainText('Size: Small');
  await expect(stat(page, 'Armour Class')).toContainText('14');
  await expect(ticks(page)).toHaveCount(2);
  await expect(ticks(page).nth(0)).toBeChecked();
  await expect(ticks(page).nth(1)).not.toBeChecked();
}

test('make Turnipfolk, play one, and change it offline', async ({ page, context }) => {
  await page.goto('');
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
  await page.getByRole('link', { name: 'Homebrew' }).click();
  await page.getByRole('button', { name: 'Make a new species' }).click();
  const about = page.getByRole('region', { name: 'About the species' });
  await about.getByLabel('Name').fill('Turnipfolk');
  await about.getByLabel('Creature type').fill('Plant');
  await about.getByLabel('Size').selectOption('Small');
  await about.getByLabel('Speed in feet', { exact: true }).fill('25');

  const trait = page.getByRole('group', { name: 'Rooted', exact: true });
  await page.getByRole('button', { name: 'Add a trait' }).click();
  // The new trait's name has the focus, ready to type in.
  await page.keyboard.type('Rooted');
  await trait.getByLabel('What it does').fill('You can stand so still that nothing moves you.');
  await trait.getByRole('button', { name: 'Add to this...' }).click();
  await trait.getByRole('button', { name: 'Limited uses' }).click();
  const uses = trait.getByRole('group', { name: 'Limited uses' });
  // With his thumb on the words, not the small circle.
  await uses.getByText('A few times a day').click();
  await expect(uses.getByRole('radio', { name: 'A few times a day' })).toBeChecked();
  await expect(uses.getByLabel('Number', { exact: true })).toHaveCount(0);
  await uses.getByText('Once a day').click();
  await uses.getByText('Something else').click();
  await uses.getByRole('button', { name: 'Add 1 to Number' }).click();
  await expect(uses.getByLabel('Number', { exact: true })).toHaveValue('2');
  await expect(uses.getByLabel('A Long Rest gives back')).toHaveValue('all');

  await trait.getByRole('button', { name: 'Add to this...' }).click();
  await trait.getByRole('button', { name: 'A number bonus' }).click();
  const bonus = trait.getByRole('group', { name: 'A number bonus' });
  await bonus.getByLabel('Number', { exact: true }).fill('1');
  await bonus.getByLabel('When').selectOption('While wearing no armour');

  await page.getByRole('link', { name: 'Back to homebrew' }).click();
  await expect(page.getByRole('listitem', { name: 'Turnipfolk' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
  await page.getByLabel('Name').fill('Bram');
  await page.getByLabel('Species').selectOption('Turnipfolk');
  await page.getByLabel('Dexterity score').fill('16');
  await ticks(page).nth(0).check();
  await expectTurnipfolk(page);
  await page.waitForTimeout(600); // saved
  await page.reload();
  await expectTurnipfolk(page);

  await context.setOffline(true);
  await page.getByRole('link', { name: 'Make your own species' }).click();
  await page.getByRole('listitem', { name: 'Turnipfolk' }).getByRole('link', { name: 'Open' }).click();
  await page.getByRole('region', { name: 'About the species' }).getByLabel('Speed in feet', { exact: true }).fill('30');
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByLabel('Speed in feet', { exact: true })).toHaveValue('30');
  await page.goBack();
  await page.goBack();
  await expect(stat(page, 'Speed')).toContainText('30 ft');
  await expect(ticks(page).nth(0)).toBeChecked();
});

test('a copy of everything brings a character and their species back after the data is cleared', async ({ page, context }) => {
  await page.goto('');
  await page.getByRole('link', { name: 'Homebrew' }).click();
  await page.getByRole('button', { name: 'Make a new species' }).click();
  const about = page.getByRole('region', { name: 'About the species' });
  await about.getByLabel('Name').fill('Turnipfolk');
  await about.getByLabel('Speed in feet', { exact: true }).fill('25');
  await page.getByRole('button', { name: 'Add a trait' }).click();
  await page.keyboard.type('Rooted');
  await page.getByLabel('What it does').fill('Nothing moves you.');
  await page.getByRole('link', { name: 'Back to homebrew' }).click();
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
  await page.getByLabel('Name').fill('Bram');
  await page.getByLabel('Species').selectOption('Turnipfolk');
  await page.getByRole('link', { name: 'Back to the roll' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).click();
  const file = await (await download).path();

  await clearEverything(page, context);
  await expect(page.getByText('No names in the register yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Homebrew' }).click();
  await expect(page.getByRole('heading', { name: 'Homebrew', exact: true })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to the roll' }).click();

  await page.getByLabel('Backup file').setInputFiles(file);
  await expect(page.getByRole('status')).toHaveText('1 character and 1 homebrew item loaded.');
  const bram = page.getByRole('listitem', { name: 'Bram' });
  await expect(bram).toContainText('Turnipfolk');
  await bram.getByRole('link', { name: 'Open' }).click();
  await expect(page.getByLabel('Species')).toHaveValue(/^hb-/);
  await expect(stat(page, 'Speed')).toContainText('25 ft');
  await expect(page.locator('summary', { hasText: 'Rooted' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await page.getByRole('link', { name: 'Homebrew' }).click();
  await expect(page.getByRole('listitem', { name: 'Turnipfolk' })).toBeVisible();
});

for (const [width, height] of [[800, 1280], [1280, 800]] as const) {
  test(`on a ${width} by ${height} screen everything fits and is big enough to touch`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await signTheRegister(page);
    const check = (where: string) => expectToFit(page, where);
    await check('sheet');
    await page.goto('#/homebrew');
    await page.getByRole('button', { name: 'Make a new species' }).click();
    await page.getByRole('button', { name: 'Add a trait' }).click();
    for (const block of ['A counter', 'A number bonus', 'Training', 'A pick from a list', 'Something that grows with level']) {
      await page.getByRole('button', { name: 'Add to this...' }).click();
      await check(`before ${block}`);
      await page.getByRole('button', { name: block, exact: true }).click();
    }
    await page.getByRole('button', { name: 'Add a trait' }).click();
    const limited = page.getByRole('group', { name: 'Not named yet' }).last();
    await limited.getByRole('button', { name: 'Add to this...' }).click();
    await limited.getByRole('button', { name: 'Limited uses' }).click();
    await check('limited uses');
    await limited.getByRole('radio', { name: 'Something else' }).check();
    await page.getByLabel('How much').selectOption('Different at different levels');
    await page.getByLabel('How many to pick').selectOption('Different at different levels');
    await check('species');
    await page.goto('#/homebrew');
    await expect(page.getByRole('listitem', { name: 'Unnamed species' })).toBeVisible();
    await check('list');
    await page.getByRole('button', { name: 'Make a new background' }).click();
    await page.getByRole('button', { name: 'Add a choice of equipment' }).click();
    await check('background');
  });
}

/** Opens the form for a new class or subclass, or a copy. */
async function openHomebrew(page: Page) {
  await page.goto('#/homebrew');
  await expect(page.getByRole('heading', { name: 'Homebrew', exact: true })).toBeVisible();
}
const level = (page: Page, n: number) => page.getByRole('listitem', { name: `Level ${n}`, exact: true });
const feature = (page: Page, name: string) => page.getByRole('group', { name, exact: true });

async function addFeature(page: Page, at: number, name: string, block: string) {
  await level(page, at).getByRole('button', { name: `Add a feature at level ${at}` }).click();
  await page.keyboard.type(name);
  await feature(page, name).getByRole('button', { name: 'Add to this...' }).click();
  await feature(page, name).getByRole('button', { name: block, exact: true }).click();
}

async function copyTheRogue(page: Page) {
  await openHomebrew(page);
  await page.getByRole('button', { name: 'Copy one to change (class)' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Rogue' }).click();
  await page.getByRole('region', { name: 'About the class' }).getByLabel('Name').fill('Toll Keeper');
}

test('make a class and a subclass, play and print both, and get both back after the data is cleared', async ({ page, context }) => {
  await page.goto('');
  await copyTheRogue(page);
  await addFeature(page, 1, 'Coins', 'A counter');
  await feature(page, 'Coins').getByRole('button', { name: 'Done' }).click();
  await addFeature(page, 1, 'Toll', 'Something that grows with level');
  await feature(page, 'Toll').getByLabel('Level 1', { exact: true }).fill('1d6');
  await feature(page, 'Toll').getByLabel('Level 5', { exact: true }).fill('2d6');
  await feature(page, 'Toll').getByRole('button', { name: 'Done' }).click();
  await expect(level(page, 4)).toContainText('Toll: 1d6');
  await expect(level(page, 5)).toContainText('Toll: 2d6');

  await page.getByRole('link', { name: 'Back to homebrew' }).click();
  await page.getByRole('button', { name: 'Make a new subclass' }).click();
  const about = page.getByRole('region', { name: 'About the subclass' });
  await about.getByLabel('Name').fill('Lamplighter');
  await about.getByLabel('Which class it belongs to').selectOption('Fighter');
  await addFeature(page, 3, 'Fireburst', 'Limited uses');
  const uses = feature(page, 'Fireburst').getByRole('group', { name: 'Limited uses' });
  await uses.getByRole('radio', { name: 'Something else' }).check();
  await uses.getByLabel('Number', { exact: true }).fill('3');
  await expect(uses.getByLabel('A Long Rest gives back')).toHaveValue('all');

  const tollKeeper = async () => {
    await expect(page.getByLabel('Class', { exact: true })).toHaveValue(/^hb-/);
    await expect(page.locator('summary', { hasText: 'Toll: 2d6' })).toBeVisible();
    await expect(page.locator('summary', { hasText: 'Fast Hands' })).toBeVisible(); // still a Thief
    await expect(page.getByLabel('Coins', { exact: true })).toHaveValue('1');
  };
  const boxes = page.getByRole('group', { name: 'Fireburst' }).getByRole('checkbox');
  const lamplighter = async () => {
    await expect(boxes).toHaveCount(3);
    await expect(boxes.nth(0)).toBeChecked();
    await expect(boxes.nth(1)).not.toBeChecked();
  };
  const paper = page.locator('.print-sheet');

  await signTheRegister(page);
  await finishCharacter(page, '5', { cls: 'Toll Keeper' });
  await page.getByRole('button', { name: 'Add 1 to Coins' }).click();
  await tollKeeper();
  await expect(paper).toContainText('Toll Toll: 2d6');
  await expect(paper).toContainText('Coins');
  await page.getByRole('link', { name: 'Back to the roll' }).click();

  await page.getByRole('button', { name: 'Sign the register (new character)' }).click();
  await finishCharacter(page, '3', { cls: 'fighter' });
  await page.getByLabel('Name').fill('Wick');
  await boxes.nth(0).check();
  await lamplighter();
  await expect(paper).toContainText('Fireburst');
  await expect(paper).toContainText('Long rest restores all.');
  await page.getByRole('link', { name: 'Back to the roll' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).click();
  const file = await (await download).path();
  await clearEverything(page, context);
  await expect(page.getByText('No names in the register yet.')).toBeVisible();
  await page.getByLabel('Backup file').setInputFiles(file);
  await expect(page.getByRole('status')).toHaveText('2 characters and 2 homebrew items loaded.');
  await page.getByRole('listitem', { name: 'Thora' }).getByRole('link', { name: 'Open' }).click();
  await tollKeeper();
  await page.getByRole('link', { name: 'Back to the roll' }).click();
  await page.getByRole('listitem', { name: 'Wick' }).getByRole('link', { name: 'Open' }).click();
  await lamplighter();
  await openHomebrew(page);
  await expect(page.getByRole('listitem', { name: 'Toll Keeper' })).toBeVisible();
  await expect(page.getByRole('listitem', { name: 'Lamplighter' })).toContainText('Belongs to: Fighter');
});

for (const [width, height] of [[360, 740], [800, 1280], [1280, 800]] as const) {
  test(`on a ${width} by ${height} screen the class and subclass forms fit, and keep his place`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('');
    await copyTheRogue(page);
    await expectToFit(page, 'class');
    for (const [n, name] of [[1, 'Sneak Attack'], [1, 'Expertise'], [3, 'Rogue Subclass'], [19, 'Epic Boon'], [20, 'Stroke of Luck']] as const) {
      const button = level(page, n).getByRole('button', { name, exact: true });
      await button.scrollIntoViewIfNeeded();
      const top = async () => (await button.boundingBox())!.y;
      const before = await top();
      await button.click();
      await expect(feature(page, name).getByRole('button', { name: 'Done' })).toBeAttached();
      // The one open before has closed above it, and it has not moved.
      expect(Math.abs((await top()) - before), name).toBeLessThan(2);
      await expectToFit(page, name);
      // Closed from the bottom, and opened again for the next one to close.
      await feature(page, name).getByRole('button', { name: 'Done' }).click();
      await expect(button).toBeFocused();
      await expect(button).toBeInViewport();
      await button.click();
    }
    // Moved to another level, it is still open in front of him.
    await feature(page, 'Stroke of Luck').getByLabel('Level', { exact: true }).selectOption('2');
    const moved = level(page, 2).getByLabel('Level', { exact: true });
    await expect(moved).toBeFocused();
    await expect(moved).toBeInViewport();

    // A usual part opens where he can see it, and not only its name.
    const extra = page.getByRole('button', { name: 'Extra Attack', exact: true }).first();
    await extra.scrollIntoViewIfNeeded();
    await extra.click();
    const added = feature(page, 'Extra Attack');
    await expect(added.getByLabel('Name', { exact: true })).toBeFocused();
    const box = (await added.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + Math.min(box.height, height)).toBeLessThanOrEqual(height + 1);

    await openHomebrew(page);
    await expectToFit(page, 'list');
    await page.getByRole('button', { name: 'Make a new class' }).click();
    const row = page.getByRole('group', { name: 'Add a common part, ready made:' });
    const places = () => row.getByRole('button').evaluateAll((all) => all.map((b) => [b.textContent, (b as HTMLElement).offsetLeft, (b as HTMLElement).offsetTop - (b.parentElement as HTMLElement).offsetTop]));
    await expect(row.getByRole('button')).toHaveCount(3);
    const start = await places();
    await page.getByRole('region', { name: 'About the class' }).getByLabel('Name').fill('K'.repeat(60));
    await openHomebrew(page);
    await page.getByRole('button', { name: 'Make a new subclass' }).click();
    await page.getByRole('region', { name: 'About the subclass' }).getByLabel('Name').fill('Lamplighter');
    await page.getByLabel('Which class it belongs to').selectOption('K'.repeat(60));
    await expectToFit(page, 'subclass with no choice');
    await page.getByRole('link', { name: 'Back to homebrew' }).click();
    await expectToFit(page, 'list with a subclass that has no choice');
    await page.getByRole('link', { name: /^Open K+$/ }).last().click();
    await row.getByRole('button', { name: 'Subclass choice' }).click();
    expect(await places()).toEqual(start);
    await expectToFit(page, 'usual parts');

    await openHomebrew(page);
    await page.getByRole('button', { name: 'Make a new subclass' }).click();
    await page.getByRole('button', { name: 'Raise ability scores' }).click();
    await expectToFit(page, 'subclass');
  });
}

test('sixty letters without a space don’t widen the sheet on a phone', async ({ page }) => {
  const LONG = 'W'.repeat(60);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('');
  await copyTheRogue(page);
  await addFeature(page, 1, LONG, 'Something that grows with level');
  await feature(page, LONG).getByLabel('What is it?').fill(LONG);
  await feature(page, LONG).getByLabel('Level 1', { exact: true }).fill(LONG);
  await expectToFit(page, 'form');
  await signTheRegister(page);
  await finishCharacter(page, '3', { cls: 'Toll Keeper' });
  await expect(page.locator('summary', { hasText: LONG })).toBeVisible();
  await expectToFit(page, 'sheet');
});

for (const [width, height] of [[360, 740], [800, 1280]] as const) {
  test.describe(`hints by touch at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test('fit on every form, open and close, and never disturb what is typed', async ({ page }) => {
      await page.goto('');
      const hints = page.getByRole('button', { name: /^Hints: / });
      for (const kind of ['species', 'background', 'class', 'subclass']) {
        await openHomebrew(page);
        await page.getByRole('button', { name: `Make a new ${kind}`, exact: true }).tap();
        await expect(hints).toHaveText('Hints: on');
        const name = page.getByRole('region', { name: `About the ${kind}` }).getByLabel('Name', { exact: true });
        await name.fill('Lamplighter');
        const check = async (where: string) => {
          await expectToFit(page, `${kind}: ${where}`);
          await expectApart(page, `${kind}: ${where}`);
        };
        await check('hints on');
        for (const see of await page.getByRole('button', { name: /^See examples/ }).all()) {
          await see.tap();
          const dialog = page.getByRole('dialog');
          await expect(dialog).toBeInViewport({ ratio: 1 });
          expect(await dialog.locator('.dialog-content').evaluate((el) => el.scrollWidth <= el.clientWidth), kind).toBe(true);
          await dialog.getByRole('button', { name: 'Close' }).tap();
          await expect(dialog).toHaveCount(0);
          await expect(see).toBeFocused();
        }
        await expect(name).toHaveValue('Lamplighter');
        await page.evaluate(() => scrollTo(0, 0));
        const before = await hints.boundingBox();
        await hints.tap();
        await expect(page.getByRole('button', { name: /^See examples/ })).toHaveCount(0);
        expect((await hints.boundingBox())!.y).toBe(before!.y);
        await check('hints off');
        await expect(name).toHaveValue('Lamplighter');
        await hints.tap();
      }

      await openHomebrew(page);
      await page.getByRole('button', { name: 'Make a new species' }).tap();
      await page.getByRole('button', { name: 'Add a trait' }).tap();
      await page.keyboard.type('Rooted');
      const trait = page.getByRole('group', { name: 'Rooted', exact: true });
      await trait.getByRole('button', { name: 'Add to this...' }).tap();
      await expectToFit(page, 'things to add');
      await expectApart(page, 'things to add');
      await trait.getByRole('button', { name: 'See examples' }).tap();
      await expect(page.getByRole('dialog').getByRole('heading', { name: 'Giant Ancestry' })).toBeAttached();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await trait.getByRole('button', { name: 'Limited uses' }).tap();
      await expect(trait.getByRole('radio', { name: 'Once a day' })).toBeFocused();
      await expect(trait.getByLabel('Name', { exact: true })).toHaveValue('Rooted');

      // A copy that has something of its own to pick.
      await openHomebrew(page);
      await page.getByRole('button', { name: 'Copy one to change (species)' }).tap();
      await page.getByRole('dialog').getByRole('button', { name: 'Human' }).tap();
      await expect(page.getByText('Something you pick on the sheet.')).toBeVisible();
      await expectToFit(page, 'copied species');
      await expectApart(page, 'copied species');
      await page.goBack();
      await page.getByRole('listitem', { name: 'Unnamed species' }).getByRole('link', { name: 'Open' }).tap();

      // Off is still off after a reload.
      await hints.tap();
      await expect(hints).toHaveText('Hints: off');
      await page.waitForTimeout(600); // saved
      await page.reload();
      await expect(hints).toHaveText('Hints: off');
      await expect(trait.getByRole('radio', { name: 'Once a day' })).toBeChecked();
    });
  });
}
