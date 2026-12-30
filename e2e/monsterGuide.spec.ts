// Phineas's questions by touch, offline: from an idea to a printed poster, and a monster that is copied, changed and kept.
import { expect, test, type Page } from '@playwright/test';
import { clearDatabase, expectToFit, faint, load, offlineReady, stock } from './helpers';

const STEPS = ['What is it?', 'How big, and how dangerous?', 'What does it do?', 'What makes it special?', 'Has it got a secret?', 'Look it over'];

/** The step is on screen from its top, can be read, and has nothing off the side or too small to touch. */
async function atStep(page: Page, n: number) {
  await expect(page.getByRole('heading', { name: `Step ${n} of 6: ${STEPS[n - 1]}` })).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // No text box takes the focus, so the keyboard stays away.
  expect(await page.evaluate(() => document.activeElement!.matches('input, textarea'))).toBe(false);
  await expectToFit(page, `step ${n}`);
  expect(await faint(page), `step ${n}`).toEqual([]);
}
const pause = (page: Page) => page.waitForTimeout(350); // two quick taps in one place are taken for one
async function tap(page: Page, name: string | RegExp) {
  await pause(page);
  await page.getByRole('button', { name, exact: true }).tap();
}
const choose = (page: Page, group: string, name: string) => page.getByRole('group', { name: group }).getByText(name, { exact: true }).tap();
async function inBox(page: Page, name: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeInViewport({ ratio: 1 });
  // Its letters are those of the page behind it.
  const font = (el: Element) => getComputedStyle(el).fontFamily;
  expect(await dialog.getByRole('heading').first().evaluate(font), name).toBe(await page.locator('main').evaluate(font));
  expect(await dialog.locator('.dialog-content').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expectToFit(page, name);
  expect(await faint(page), name).toEqual([]);
  await pause(page);
  await dialog.getByRole('button', { name, exact: true }).tap();
}

for (const [width, height] of [[360, 740], [800, 1280]] as const) {
  test.describe(`by touch at ${width} by ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true, contextOptions: { reducedMotion: 'reduce' } });

    test('Mister Lid, from the sign on the home page to a poster that keeps his secret', async ({ page, context }) => {
      await page.goto('');
      await offlineReady(page);
      await context.setOffline(true);
      await page.reload();
      await page.getByRole('link', { name: /Phineas's Monster Catalogue/ }).tap();
      await tap(page, 'List a new monster');

      await atStep(page, 1);
      await page.getByLabel('What is it called?').fill('Mister Lid');
      await page.getByLabel('Describe it to a customer').fill('A handsome old chest.');
      await expect(page.getByRole('button', { name: 'Made of something' })).toHaveAttribute('aria-pressed', 'true');
      await tap(page, 'Sneaky');
      await tap(page, 'Next');

      await atStep(page, 2);
      await choose(page, 'What kind of creature is it?', 'Construct');
      await choose(page, 'How dangerous is it?', 'Trouble for anybody');
      await tap(page, 'Tougher');
      await expect(page.getByText(/^Hit Points \d+, was \d+$/)).toBeVisible();
      await expectToFit(page, 'nudged');
      await tap(page, 'Next');

      await atStep(page, 3);
      await tap(page, 'Grab');
      await inBox(page, 'Acid');
      await inBox(page, 'Add it');
      await tap(page, 'My own idea');
      await inBox(page, 'Hurt somebody');
      await page.getByRole('dialog').getByLabel('What is it called?').fill('Lid Clap');
      await inBox(page, 'Next');
      await inBox(page, 'Everybody near it');
      await inBox(page, 'Thunder');
      await inBox(page, 'Add it');
      await expect(page.getByRole('region', { name: 'What it does' }).getByRole('listitem')).toHaveCount(2);
      await tap(page, 'More ideas');
      await expectToFit(page, 'every idea');
      for (const fold of await page.locator('.idea summary').all()) await fold.evaluate((el: HTMLElement) => el.click());
      await expectToFit(page, 'every idea, unfolded');
      expect(await faint(page)).toEqual([]);
      await tap(page, 'Next');

      await atStep(page, 4);
      await choose(page, 'How fast does it walk?', 'Slowly');
      await page.getByRole('group', { name: 'What can’t it stand?' }).getByRole('button', { name: 'Fire' }).tap();
      await tap(page, 'Perfectly Still');
      await expectToFit(page, 'a trait');
      // The tablet's own Back button, and on again.
      await page.goBack();
      await atStep(page, 3);
      await tap(page, 'Next');
      await tap(page, 'Next');

      await atStep(page, 5);
      await page.getByLabel('What is it really?').fill('He is not a chest.');
      await expect(page.getByText(/A picture of what it pretends to be keeps the secret better/)).toBeVisible();
      await page.getByLabel('How could somebody find out?').fill('He breathes.');
      await tap(page, 'Next');

      await atStep(page, 6);
      await page.getByText('For the Dungeon Master', { exact: true }).tap();
      await expect(page.getByText('He is not a chest.')).toBeVisible();
      await expectToFit(page, 'both sides');
      expect(await faint(page)).toEqual([]);
      await tap(page, /^Some assembly needed/);
      await pause(page);
      await page.getByRole('link', { name: 'See its page' }).last().tap();

      await expect(page.getByRole('button', { name: 'For everyone' })).toHaveAttribute('aria-pressed', 'true');
      await page.emulateMedia({ media: 'print' });
      const poster = page.locator('.print-poster');
      await expect(poster).toContainText('Mister Lid');
      await expect(poster).toContainText('A handsome old chest.');
      await expect(poster).toContainText('Some assembly needed.');
      expect(await page.locator('main').evaluate((main) => (main as HTMLElement).innerText)).not.toMatch(/not a chest|breathes|Lid Clap|\d/);
      await page.emulateMedia({ media: null });
      await tap(page, 'For the Dungeon Master');
      await expect(page.locator('.stat-block')).toContainText(/Lid Clap \(Recharge 5–6\)\. Dexterity Saving Throw: DC \d+/);
      await expect(page.locator('.stat-block')).toContainText('He is not a chest.');
    });

    test('Soggy Bottom does one silly thing, is duplicated, changed, backed up, cleared and put back', async ({ page, context }, info) => {
      await page.goto('#/monsters');
      await offlineReady(page);
      await context.setOffline(true);
      await tap(page, 'List a new monster');
      await page.getByLabel('What is it called?').fill('Soggy Bottom');
      await page.getByLabel('Describe it to a customer').fill('A harmless puddle.');
      await tap(page, 'Next');
      await choose(page, 'What kind of creature is it?', 'Ooze');
      await choose(page, 'How dangerous is it?', 'Harmless, probably');
      await tap(page, 'Next');
      await tap(page, 'Splash');
      await inBox(page, 'Cold');
      await inBox(page, 'Add it');
      await pause(page);
      await page.getByRole('link', { name: 'See its page' }).tap();
      await tap(page, 'For the Dungeon Master');
      await expect(page.locator('.stat-block')).toContainText('The target is wet.');

      await page.getByRole('link', { name: 'Back to the catalogue' }).tap();
      await tap(page, 'More for Soggy Bottom');
      await page.getByRole('dialog').getByRole('button', { name: 'Duplicate' }).tap();
      await page.getByRole('link', { name: 'Open Soggy Bottom (copy)' }).tap();
      await page.getByRole('link', { name: 'Change it' }).tap();
      await atStep(page, 1);
      await page.getByRole('link', { name: 'Open the whole form' }).tap();
      await expect(page.getByRole('heading', { name: 'The whole form: Soggy Bottom (copy)' })).toBeVisible();
      await expectToFit(page, 'the form');
      expect(await faint(page)).toEqual([]);
      await page.getByLabel('Name', { exact: true }).first().fill('Soggier Bottom');
      await page.getByLabel('Hit Points', { exact: true }).fill('1d4 + 1');
      await page.getByRole('link', { name: 'See its page' }).tap();
      await expect(page.getByRole('heading', { name: 'Soggier Bottom' }).first()).toBeVisible();
      await page.getByRole('link', { name: 'Back to the catalogue' }).tap();
      await expect(page.getByRole('listitem')).toHaveCount(2);

      await page.getByRole('link', { name: 'Back to the roll' }).tap();
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Post a copy of everything (backup)' }).tap();
      const path = info.outputPath('everything.json');
      await (await download).saveAs(path);
      await page.goto('#/about');
      await clearDatabase(page);
      await page.goto('#/monsters');
      await page.reload();
      await expect(page.getByText('Nothing in stock. Phineas blames the weather.')).toBeVisible();
      await page.getByRole('link', { name: 'Back to the roll' }).tap();
      await load(page, path);
      await expect(page.locator('.done')).toContainText('2 monsters');
      await page.goto('#/monsters');
      await expect(page.getByRole('link', { name: 'Open Soggy Bottom', exact: true })).toBeVisible();
      await page.getByRole('link', { name: 'Open Soggier Bottom' }).tap();
      await tap(page, 'For the Dungeon Master');
      await expect(page.locator('.stat-block')).toContainText('(1d4 + 1)');
      await expect(page.locator('.stat-block')).toContainText('Splash');
    });
  });
}

for (const width of [360, 800, 1280]) {
  test(`every step and the form fit at ${width}, with the longest of words in every part`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const WIDE = 'W'.repeat(200);
    const attack = { kind: 'melee', damageType: 'Bludgeoning', share: 'usual', own: { dice: '20d12 + 99', toHit: 99 }, reach: 999 };
    const parts = (start: string) =>
      Array.from({ length: 5 }, (_, i) => ({ id: `${start}${i}`, name: WIDE, text: WIDE, often: 'three', attack: i % 2 ? attack : { ...attack, kind: 'area' } }));
    const wide = {
      schemaVersion: 1, id: 'mon-wide', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', name: WIDE, look: WIDE, pitch: WIDE,
      secret: { truth: WIDE, tell: WIDE, wants: WIDE }, size: 'Gargantuan', type: 'Monstrosity', danger: '30', nudges: { tough: 1, hits: 1, armor: 1 },
      own: { hitPoints: '100d20 + 999', armorClass: 99 }, speeds: { walk: 999, fly: 999 },
      shrugsOff: { resists: ['Fire'], immune: ['Cold'], hates: ['Acid'], conditions: [WIDE] }, skills: ['stealth'], senses: WIDE, languages: WIDE,
      traits: parts('t'), actions: parts('a'), bonusActions: parts('b'), reactions: parts('r'),
    };
    await stock(page, '#/monsters', [wide]);
    for (const step of ['edit', 'edit/2', 'edit/3', 'edit/4', 'edit/5', 'edit/6', 'form']) {
      await page.goto(`#/m/mon-wide/${step}`);
      await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText(step === 'form' ? /^The whole form/ : /^Step/);
      for (const fold of await page.locator('main summary').all()) await fold.evaluate((el: HTMLElement) => el.click());
      await expectToFit(page, step);
      expect(await faint(page), step).toEqual([]);
    }
  });
}

test('by keyboard: an idea is added with its two questions, and the focus stays where he was', async ({ page }) => {
  await page.goto('#/monsters');
  await page.getByRole('button', { name: 'List a new monster' }).click();
  await page.getByLabel('Describe it to a customer').fill('a furry thing');
  for (let i = 0; i < 2; i++) {
    await page.getByRole('button', { name: 'Next' }).focus();
    await page.keyboard.press('Enter');
  }
  const bite = page.getByRole('button', { name: 'Bite', exact: true });
  await bite.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'Cold' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'How often can it do that?' })).toBeFocused();
  await page.getByRole('button', { name: 'Add it' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(bite).toBeFocused();
  await expect(bite).toHaveAttribute('aria-pressed', 'true');
});
