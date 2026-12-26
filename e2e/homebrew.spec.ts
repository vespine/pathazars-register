import { expect, test, type Page } from '@playwright/test';
import { signTheRegister } from './helpers';

const stat = (page: Page, name: string) => page.getByRole('group', { name, exact: true });
const ticks = (page: Page) => page.getByRole('group', { name: 'Rooted' }).getByRole('checkbox');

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

  // As "Clear browsing data" does. The app is left first, so that nothing of it is still running.
  const origin = new URL(page.url()).origin;
  await page.goto('about:blank');
  const browser = await context.newCDPSession(page);
  await browser.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' });
  await page.goto('');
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
    const check = async (where: string) => {
      const small = await page.evaluate(() => {
        const controls = 'main button, main a.button, main a.make-own, main select, main textarea, main input:not([type=checkbox], [type=radio]), main label:has(input)';
        return [...document.querySelectorAll(controls)]
          .filter((el) => el.checkVisibility())
          .map((el) => ({ el, box: el.getBoundingClientRect() }))
          .filter(({ box }) => box.height < 44 || box.width < 44 || box.right > innerWidth)
          .map(({ el, box }) => `${el.outerHTML.slice(0, 100)} ${box.width}x${box.height}`);
      });
      expect(small, where).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), where).toBe(true);
    };
    await check('sheet');
    await page.goto('#/homebrew');
    await page.getByRole('button', { name: 'Make a new species' }).click();
    await page.getByRole('button', { name: 'Add a trait' }).click();
    for (const block of ['A counter', 'A number bonus', 'Training', 'A pick from a list', 'Something that grows with level']) {
      await page.getByRole('button', { name: 'Add to this...' }).click();
      await check(`before ${block}`);
      await page.getByRole('button', { name: block, exact: true }).click();
    }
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
