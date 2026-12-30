// Phineas's questions and the whole form in the whole app: changing his mind, leaving and coming back, and keeping
// everything that he has set or written himself.
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeBackup } from '../../../character/backup';
import { atDanger } from '../../../monsters/byDanger';
import { ATTACK_IDEAS } from '../../../monsters/guide/attacks';
import { PITCHES } from '../../../monsters/guide/pitches';
import type { Monster, Part } from '../../../monsters/model';
import * as db from '../../../storage/db';
import { clatterjaw, misterLid, soggyBottom } from '../../../test/monsters';
import { pictureOf } from '../../../test/pictures';
import { App } from '../../App';
import { lastChanged } from '../../format';
import { resetHints } from '../../hintsSetting';
import { forgetGuides } from '../../homebrew/guide/memory';
import * as shrinking from '../../pictures/shrink';
import { reset } from '../../unsaved';

const closeApp = () => {
  cleanup();
  reset();
  resetHints();
  forgetGuides();
};
beforeEach(async () => {
  closeApp();
  location.hash = '';
  for (const { id } of (await db.loadAll()).monsters) await db.removeMonster(id);
});
afterEach(() => void vi.restoreAllMocks());

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const field = (label: string | RegExp) => screen.getByLabelText<HTMLInputElement>(label);
const type = (label: string | RegExp, value: string) => fireEvent.input(field(label), { target: { value } });
const pressed = (name: string) => button(name).getAttribute('aria-pressed') === 'true';
const dialog = () => within(screen.getByRole('dialog'));
const answer = (name: string | RegExp) => fireEvent.click(dialog().getByRole('button', { name }));
const pick = (group: string, name: string) => fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('radio', { name }));
const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
const have = (title: string) =>
  within(screen.getByRole('region', { name: title })).getAllByRole('listitem').map((li) => li.querySelector('.had-name')!.textContent);
const DOES = 'What it does';
const HAS = 'What makes it special so far';
const stored = async (id: string) => (await db.loadAll()).monsters.find((m) => m.id === id)!;
const saved = (id: string, check: (m: Monster) => void) => waitFor(async () => check(await stored(id)));

const STEPS = ['What is it?', 'How big, and how dangerous?', 'What does it do?', 'What makes it special?', 'Has it got a secret?', 'Look it over'];
const atStep = (n: number) => heading(`Step ${n} of 6: ${STEPS[n - 1]}`);
const hrefOf = (m: Monster, step: number | string) => (step === 'form' ? `#/m/${m.id}/form` : `#/m/${m.id}/edit/${step}`);
async function open(m: Monster, step: number | string = 1) {
  await db.saveMonster(m);
  location.hash = hrefOf(m, step);
  render(<App />);
  await (step === 'form' ? heading(/^The whole form/) : atStep(typeof step === 'number' && step <= STEPS.length ? step : 1));
}
async function goTo(m: Monster, step: number) {
  location.hash = hrefOf(m, step);
  await atStep(step);
}
const HIS: Part = {
  id: 'his', name: 'Lid Snap', text: 'Mind your fingers.', often: 'three',
  attack: { kind: 'melee', damageType: 'Piercing', share: 'big', own: { toHit: 9, dice: '3d4 + 1' }, reach: 5 },
};

test('from the catalogue: a new one opens at the first question, and Next and Back go through all six', async () => {
  location.hash = '#/monsters';
  render(<App />);
  await fireEvent.click(await screen.findByRole('button', { name: 'List a new monster' }));
  expect(await atStep(1)).toBe(document.activeElement);
  expect(screen.getByText('Phineas has a few questions.')).toBeTruthy();
  for (const n of [2, 3, 4, 5, 6]) {
    await tap('Next');
    expect(await atStep(n)).toBe(document.activeElement);
  }
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  await tap('Back');
  await atStep(5);
  // Skipping everything still leaves a monster, and only one.
  const { monsters } = await db.loadAll();
  expect(monsters).toHaveLength(1);
  expect(monsters[0]).toMatchObject({ name: '', actions: [], own: {}, danger: '1/4' });
  location.hash = `#/m/${monsters[0]!.id}/edit`;
  await atStep(1);
  // The first has nothing before it but the catalogue. Opened by its address, so there is no Next to undo.
  await tap('Back');
  await screen.findByRole('button', { name: 'List a new monster' });
});

test('an unknown step is the first', async () => {
  await open(misterLid(), 9);
  await atStep(1);
});

test('his words tap what fits, and what he taps or untaps himself stays so', async () => {
  const m = misterLid({ name: '', look: '' });
  await open(m);
  await type('Describe it to a customer', 'a handsome old chest');
  expect([pressed('Made of something'), pressed('Loud'), pressed('Silly')]).toEqual([true, false, false]);
  await tap('Made of something');
  await tap('Silly');
  await type('What is it called?', 'Mister Lid, a wooden box');
  expect([pressed('Made of something'), pressed('Silly')]).toEqual([false, true]);
  await goTo(m, 3);
  await goTo(m, 1);
  expect([pressed('Made of something'), pressed('Silly')]).toEqual([false, true]);
  await saved(m.id, (s) => expect(s).toMatchObject({ name: 'Mister Lid, a wooden box', look: 'a handsome old chest' }));
});

test('a picture can be added, and is only taken off if he says so', async () => {
  vi.spyOn(shrinking, 'openImage').mockResolvedValue({ width: 60, height: 75, close() {} } as ImageBitmap);
  vi.spyOn(shrinking, 'shrink').mockResolvedValue(pictureOf(3));
  const m = misterLid();
  await open(m);
  await screen.findByRole('button', { name: 'Add a picture' });
  await fireEvent.change(field('Picture file'), { target: { files: [new File([], 'lid.png')] } });
  await fireEvent.click(await screen.findByRole('button', { name: 'Pin it up' }));
  await screen.findByRole('img', { name: "Mister Lid's picture" });
  expect((await db.readPictures()).get(m.id)).toEqual(pictureOf(3));
  await tap('Take the picture off');
  await answer('Keep it');
  expect((await db.readPictures()).size).toBe(1);
  await tap('Take the picture off');
  await answer('Take it off');
  await waitFor(async () => expect((await db.readPictures()).size).toBe(0));
  await screen.findByRole('button', { name: 'Add a picture' });
  // That is kept apart from the monster.
  expect(await stored(m.id)).toEqual(m);
});

test('a picture that can’t be saved is not passed over in silence', async () => {
  vi.spyOn(shrinking, 'openImage').mockResolvedValue({ width: 60, height: 75, close() {} } as ImageBitmap);
  vi.spyOn(shrinking, 'shrink').mockResolvedValue(pictureOf(3));
  await open(misterLid());
  vi.spyOn(db, 'savePicture').mockRejectedValue(new Error('disk full'));
  await fireEvent.change(field('Picture file'), { target: { files: [new File([], 'lid.png')] } });
  await fireEvent.click(await screen.findByRole('button', { name: 'Pin it up' }));
  expect((await screen.findByRole('alert')).textContent).toBe("The picture couldn't be saved. Nothing was changed.");
});

test('its size, type and danger are picked from cards, with the exact number below', async () => {
  const m = misterLid({ look: 'a chest', type: 'Beast', danger: '1/4' });
  await open(m, 2);
  expect(screen.getByText('The number is the level of four heroes who could take it on.')).toBeTruthy();
  await pick('How big is it?', 'Huge');
  await pick('What kind of creature is it?', 'Construct');
  await pick('How dangerous is it?', 'Bring everyone you know');
  await saved(m.id, (s) => expect(s).toMatchObject({ size: 'Huge', type: 'Construct', danger: '5' }));
  await tap('CR 8');
  expect(pressed('CR 8')).toBe(true);
  await pick('How dangerous is it?', 'Harmless, probably');
  expect(screen.queryByRole('button', { name: /^CR/ })).toBeNull();
  // Back to the one that he had picked there.
  await pick('How dangerous is it?', 'Bring everyone you know');
  expect(pressed('CR 8')).toBe(true);
  await saved(m.id, (s) => expect(s.danger).toBe('8'));
});

test('a nudge says what it did in numbers, and tapping it again takes it away', async () => {
  const m = soggyBottom({ danger: '3' });
  await open(m, 2);
  const says = () => screen.getByRole('group', { name: 'How tough is it?' }).textContent;
  const plain = /Hit Points (\d+)/.exec(says()!)![1];
  await tap('Tougher');
  expect(says()).toMatch(new RegExp(`Hit Points \\d+, was ${plain}`));
  expect(Number(/Hit Points (\d+)/.exec(says()!)![1])).toBeGreaterThan(Number(plain));
  await tap('Weaker');
  expect(Number(/Hit Points (\d+)/.exec(says()!)![1])).toBeLessThan(Number(plain));
  await tap('Hits harder');
  expect(screen.getByRole('group', { name: 'How hard does it hit?' }).textContent).toMatch(/A usual hit does \d+, was \d+/);
  await tap('Harder to hit');
  expect(screen.getByRole('group', { name: 'How hard is it to hit?' }).textContent).toMatch(/Armor Class \d+, was \d+/);
  await saved(m.id, (s) => expect(s.nudges).toEqual({ tough: -1, hits: 1, armor: 1 }));
  await tap('Weaker');
  expect(says()).toContain(`Hit Points ${plain}`);
  await saved(m.id, (s) => expect(s.nudges.tough).toBe(0));
});

test('where he has set a number himself, a nudge isn’t offered in its place', async () => {
  const m = clatterjaw();
  await open(m, 2);
  expect(screen.queryByRole('button', { name: 'Tougher' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Harder to hit' })).toBeNull();
  expect(screen.getByRole('group', { name: 'How tough is it?' }).textContent).toMatch(/You set its Hit Points yourself: 90 \(12d10 \+ 24\)/);
  expect(button('Hits harder')).toBeTruthy();
  await pick('How dangerous is it?', 'Run');
  await saved(m.id, (s) => expect(s).toEqual({ ...m, danger: '17', updatedAt: expect.any(String) }));
  expect((await stored(m.id)).updatedAt > m.updatedAt).toBe(true);
});

test('an idea that hurts asks what kind of hurt and how often, and is taken off without asking while it is as made', async () => {
  const m = misterLid({ look: 'a scaly lizard' });
  await open(m, 3);
  expect(screen.getByRole('heading', { name: 'Ideas that fit' })).toBeTruthy();
  await tap('Breath');
  expect(dialog().getByRole('button', { name: 'Thunder' })).toBeTruthy();
  expect(dialog().getByRole('button', { name: 'Fire' }).textContent).toContain('The usual one');
  await answer('Cold');
  expect(dialog().getByRole<HTMLInputElement>('radio', { name: 'It needs a moment' }).checked).toBe(true);
  await answer('Add it');
  expect(have(DOES)).toEqual([expect.stringMatching(/^BreathCold · about \d+ damage · It needs a moment$/)]);
  await saved(m.id, (s) => expect(s.actions).toMatchObject([
    { name: 'Breath', often: 'recharge', attack: { damageType: 'Cold', share: 'usual', area: { shape: 'cone', feet: 15 }, save: 'dex' } },
  ]));
  expect(pressed('Breath')).toBe(true);
  await tap('Breath');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(pressed('Breath')).toBe(false);
  await saved(m.id, (s) => expect(s.actions).toEqual([]));
});

test('closing the questions adds nothing', async () => {
  const m = misterLid({ look: 'scaly' });
  await open(m, 3);
  await tap('Breath');
  await answer('Cancel');
  expect(screen.queryByRole('region', { name: DOES })).toBeNull();
  await tap('Breath');
  await answer('Cold');
  await answer('Back');
  expect(dialog().getByRole('button', { name: 'Cold' }).getAttribute('aria-pressed')).toBe('true');
});

test('one that he has can have its hurt and how often changed, and keeps all the rest', async () => {
  const m = misterLid({ actions: [HIS] });
  await open(m, 3);
  expect(have(DOES)).toEqual(['Lid SnapPiercing · about 8 damage · Three times a day']);
  await tap('Change Lid Snap');
  await answer('Acid');
  expect(dialog().getByRole<HTMLInputElement>('radio', { name: 'Three times a day' }).checked).toBe(true);
  await fireEvent.click(dialog().getByRole('radio', { name: 'Once a day' }));
  await answer('Done');
  await saved(m.id, (s) => expect(s.actions).toEqual([{ ...HIS, often: 'once', attack: { ...HIS.attack!, damageType: 'Acid' } }]));
});

test('one that he has changed or made up is only taken off if he says so', async () => {
  const mine: Part = { ...HIS, id: 'mine', name: 'Bite' };
  const m = misterLid({ look: 'furry', actions: [mine, HIS] });
  await open(m, 3);
  expect(pressed('Bite')).toBe(true);
  await tap('Bite');
  await answer('Keep it');
  await tap('Take off: Lid Snap');
  await answer('Keep it');
  expect(await stored(m.id)).toEqual(m);
  await tap('Take off: Lid Snap');
  await answer('Take it off');
  await saved(m.id, (s) => expect(s.actions).toEqual([mine]));
});

test('no more than four in the guide, and it says why. Those that the form added all stay', async () => {
  const five = ['One', 'Two', 'Three', 'Four', 'Five'].map((name, i) => ({ id: `n${i}`, name, text: 'It does it.' }));
  const m = misterLid({ look: 'sneaky', actions: five });
  await open(m, 3);
  expect(have(DOES)).toHaveLength(5);
  await tap('Vanish');
  expect(button('Vanish').textContent).toContain('Take one off first');
  expect(button('My own idea').getAttribute('aria-disabled')).toBe('true');
  expect(await stored(m.id)).toEqual(m);
  await tap('Take off: Five');
  await answer('Take it off');
  await tap('Take off: Four');
  await answer('Take it off');
  await tap('Vanish');
  expect(have(DOES)).toHaveLength(4);
});

test('an idea of his own that hurts, half made, left and finished later', async () => {
  const m = misterLid();
  await open(m, 3);
  await tap('My own idea');
  await answer('Hurt somebody');
  await fireEvent.input(dialog().getByLabelText('What is it called?'), { target: { value: 'Lid Clap' } });
  await fireEvent.input(dialog().getByLabelText('What does it do?'), { target: { value: 'It claps.' } });
  await goTo(m, 1);
  await goTo(m, 3);
  expect(button('My own idea').textContent).toContain('Go on with the one you began.');
  await tap('My own idea');
  expect(dialog().getByLabelText<HTMLInputElement>('What is it called?').value).toBe('Lid Clap');
  await answer('Next');
  await answer('Everybody near it');
  await answer('Thunder');
  expect(dialog().getByRole<HTMLInputElement>('radio', { name: 'It needs a moment' }).checked).toBe(true);
  await answer('Add it');
  await saved(m.id, (s) => expect(s.actions).toMatchObject([{
    name: 'Lid Clap', text: 'It claps.', often: 'recharge',
    attack: { kind: 'area', damageType: 'Thunder', share: 'usual', area: { shape: 'around', feet: 10 }, save: 'dex' },
  }]));
  expect(button('My own idea').textContent).not.toContain('Go on with');
});

test('an idea of his own that hurts nobody has no attack', async () => {
  const m = soggyBottom();
  await open(m, 3);
  await tap('My own idea');
  await answer('Something else');
  await fireEvent.input(dialog().getByLabelText('What is it called?'), { target: { value: 'Blub' } });
  await answer('It...');
  expect(dialog().getByLabelText<HTMLTextAreaElement>('What does it do?').value).toBe('It ');
  await answer('Next');
  await answer('Add it');
  await saved(m.id, (s) => expect(s.actions).toEqual([{ id: s.actions[0]!.id, name: 'Blub', text: 'It ' }]));
});

test('how it moves: another way is added, and his own number comes back if he takes it off and changes his mind', async () => {
  const m = clatterjaw({ speeds: { walk: 25, swim: 70 } });
  await open(m, 4);
  expect(screen.getByRole<HTMLInputElement>('radio', { name: '25 feet' }).checked).toBe(true);
  expect(button(/^It swims/).textContent).toContain('70 feet');
  await tap(/^It swims/);
  await tap(/^It flies/);
  await saved(m.id, (s) => expect(s.speeds).toEqual({ walk: 25, fly: 60 }));
  await goTo(m, 3);
  await goTo(m, 4);
  await tap(/^It swims/);
  await pick('How fast does it walk?', 'It doesn’t');
  await saved(m.id, (s) => expect(s.speeds).toEqual({ walk: 0, fly: 60, swim: 70 }));
});

test('what can’t hurt it and what it can’t stand: never both, and what the form set stays', async () => {
  const m = clatterjaw();
  await open(m, 4);
  const inGroup = (group: string, name: string) => within(screen.getByRole('group', { name: group })).getByRole('button', { name });
  const [CANT_HURT, CANT_STAND] = ['What can’t hurt it at all?', 'What can’t it stand?'];
  expect(inGroup(CANT_HURT, 'Poison').getAttribute('aria-pressed')).toBe('true');
  await fireEvent.click(inGroup(CANT_STAND, 'Poison'));
  expect(screen.getByRole('group', { name: CANT_STAND }).textContent).toMatch(/Poison can’t hurt it at all/);
  await fireEvent.click(inGroup(CANT_STAND, 'Fire'));
  await saved(m.id, (s) => expect(s.shrugsOff).toEqual({ ...m.shrugsOff, hates: ['Bludgeoning', 'Fire'] }));
  await fireEvent.click(inGroup(CANT_STAND, 'Bludgeoning'));
  await saved(m.id, (s) => expect(s.shrugsOff).toEqual({ ...m.shrugsOff, hates: ['Fire'] }));
});

test('traits are added, made up and taken off as actions are', async () => {
  const m = clatterjaw({ look: 'A dead crocodile.' });
  await open(m, 4);
  expect(have(HAS)).toEqual(['Loose BonesYour own']);
  await tap('Stench');
  await tap('My own idea');
  await fireEvent.input(dialog().getByLabelText('What is it called?'), { target: { value: 'Rattly' } });
  await answer('Next');
  await answer('Add it');
  await saved(m.id, (s) => {
    expect(s.traits.map((t) => t.name)).toEqual(['Loose Bones', 'Stench', 'Rattly']);
    expect(s.actions).toEqual(m.actions);
  });
  await tap('Stench');
  expect(screen.queryByRole('dialog')).toBeNull();
  await saved(m.id, (s) => expect(s.traits.map((t) => t.name)).toEqual(['Loose Bones', 'Rattly']));
});

test('what an idea means is there before he takes it, with its numbers at this danger', async () => {
  const m = misterLid({ look: 'slimy', danger: '5' });
  await open(m, 3);
  const grab = button('Grab').parentElement!;
  expect(grab.querySelector('details')!.textContent).toMatch(new RegExp(`Its page will say:.*Melee Attack Roll:.*escape DC ${atDanger('5').dc[1]}\\).*Grappled`));
});

test('the secret is saved, and the picture is only spoken of once he has one and no picture', async () => {
  const m = misterLid({ secret: { truth: '', tell: '', wants: '' } });
  await open(m, 5);
  const NOTE = /shadow/;
  expect(screen.getByText('No secrets. How dull. How honest.')).toBeTruthy();
  expect(screen.queryByText(NOTE)).toBeNull();
  await type('What is it really?', 'It is not a chest.');
  expect(screen.queryByText('No secrets. How dull. How honest.')).toBeNull();
  await screen.findByText(NOTE);
  await type('How could somebody find out?', 'It breathes.');
  await type('What does it want?', 'Fingers.');
  await saved(m.id, (s) => expect(s.secret).toEqual(misterLid().secret));
  expect(screen.getAllByText(NOTE)).toHaveLength(1);
  await db.savePicture(m.id, pictureOf(1));
  await goTo(m, 1);
  await goTo(m, 5);
  await screen.findByRole('img', { name: "Mister Lid's picture" });
  expect(screen.queryByText(NOTE)).toBeNull();
});

test('look it over: the page, the numbers behind a fold, and a remark takes him to its step', async () => {
  const m = misterLid({ look: 'A handsome old chest.' });
  await open(m, 6);
  expect(screen.getByRole('article', { name: 'The page as everyone will see it' }).textContent).toContain('A handsome old chest.');
  expect(screen.getByRole('article', { name: 'The page as everyone will see it' }).textContent).not.toContain('It is not a chest.');
  expect(screen.getByText('For the Dungeon Master').closest('details')!.textContent).toContain('It is not a chest.');
  const remark = screen.getByText(/Everybody has something/).closest('li')!;
  await fireEvent.click(within(remark).getByRole('link', { name: 'Go to step 4' }));
  await atStep(4);
});

test('his own sales pitch is never swapped without asking, and one of Phineas’s is', async () => {
  const m = misterLid({ look: 'a wooden chest' });
  await open(m, 6);
  const offered = () => within(screen.getByRole('group', { name: 'Or take one of mine' })).getAllByRole('button').filter((b) => b.classList.contains('card'));
  const [first, second] = offered().map((b) => b.textContent!);
  expect(PITCHES.find((p) => p.text === first)!.tags).toContain('made');
  await tap(first!);
  await tap(second!);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(field('What Phineas says to sell it').value).toBe(second);
  await tap(second!);
  expect(field('What Phineas says to sell it').value).toBe('');
  await type('What Phineas says to sell it', 'It holds things. It keeps things.');
  await tap(first!);
  await answer('Keep mine');
  expect(field('What Phineas says to sell it').value).toBe('It holds things. It keeps things.');
  await saved(m.id, (s) => expect(s.pitch).toBe('It holds things. It keeps things.'));
  await tap(first!);
  await answer('Use his');
  await saved(m.id, (s) => expect(s.pitch).toBe(first));
});

test('through every step and the form, a monster that he only looks at is not changed', async () => {
  const m = clatterjaw({ actions: [...clatterjaw().actions, HIS] });
  await open(m);
  for (const n of [2, 3, 4, 5, 6]) {
    await tap('Next');
    await atStep(n);
  }
  // At the top of every step, and below the last.
  await fireEvent.click(screen.getAllByRole('link', { name: 'Open the whole form' })[1]!);
  await heading(/^The whole form/);
  await new Promise((r) => setTimeout(r, 700));
  expect(await stored(m.id)).toEqual(m);
});

test('the danger changes after he has set numbers and written actions: his stay, and the app’s follow (Review Focus 2)', async () => {
  const bite = ATTACK_IDEAS.find((i) => i.name === 'Bite')!;
  const m = misterLid({ look: 'furry', danger: '1', actions: [HIS], own: { armorClass: 17 } });
  await open(m, 3);
  await tap('Bite');
  await answer(bite.attack!.damageType);
  await answer('Add it');
  const before = have(DOES);
  await goTo(m, 2);
  await pick('How dangerous is it?', 'Run');
  await goTo(m, 3);
  const after = have(DOES);
  expect(after[0]).toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
  await saved(m.id, (s) => {
    expect(s.actions[0]).toEqual(HIS);
    expect(s.actions[1]!.attack!.own).toBeUndefined();
    expect(s.own).toEqual({ armorClass: 17 });
    expect(s.danger).toBe('17');
  });
});

test('the whole form changes everything there is, and hands on nothing that isn’t valid', async () => {
  const m = soggyBottom();
  await open(m, 'form');
  await type('Name', 'Soggy Bottom the Second');
  await type('What everyone sees', 'A puddle.');
  await type('Phineas’s sales pitch', 'Wet.');
  await fireEvent.change(field('Danger (CR)'), { target: { value: '2' } });
  await fireEvent.change(field('Size'), { target: { value: 'Tiny' } });
  await type('Armor Class', '12');
  await type('Hit Points', '3d4 +');
  expect(screen.getByText(/^Use dice such as/)).toBeTruthy();
  await saved(m.id, (s) => expect(s.own).toEqual({ armorClass: 12 }));
  await type('Hit Points', '3d4 + 3');
  await type('Strength', '3');
  await type('Attacks on its turn', '2');
  await type('Swim', '20');
  await type('Senses', 'Blindsight 10 ft.');
  await type('Languages', 'Bubble');
  await type('What it really is', 'A lake.');
  await fireEvent.click(within(screen.getByRole('group', { name: 'Skills' })).getByRole('checkbox', { name: 'Stealth' }));
  await fireEvent.click(within(screen.getByRole('group', { name: 'Conditions that it can’t have' })).getByRole('checkbox', { name: 'Prone' }));
  await tap('Add a reaction');
  const part = within(screen.getByRole('region', { name: 'Reactions' }));
  await fireEvent.input(part.getByLabelText('Name'), { target: { value: 'Splash back' } });
  await saved(m.id, (s) => expect(s).toMatchObject({
    name: 'Soggy Bottom the Second', look: 'A puddle.', pitch: 'Wet.', danger: '2', size: 'Tiny',
    own: { armorClass: 12, hitPoints: '3d4 + 3', scores: { str: 3 }, attacks: 2 },
    speeds: { walk: 30, swim: 20 }, senses: 'Blindsight 10 ft.', languages: 'Bubble', secret: { truth: 'A lake.' },
    skills: ['stealth'], shrugsOff: { conditions: ['Prone'] }, reactions: [{ name: 'Splash back', text: '' }],
  }));
  // Blank again is as the danger gives it.
  for (const label of ['Armor Class', 'Hit Points', 'Strength', 'Attacks on its turn', 'Swim']) await type(label, '');
  await saved(m.id, (s) => {
    expect(s.own).toEqual({});
    expect(s.speeds).toEqual({ walk: 30 });
  });
});

test('in the form an attack is put together, changed and taken out, and always has all its details', async () => {
  const m = soggyBottom({ actions: [{ id: 'a', name: 'Splosh', text: 'Wet.' }] });
  await open(m, 'form');
  const part = within(screen.getByRole('region', { name: 'Actions' }));
  const set = (label: string, value: string) => fireEvent.change(part.getByLabelText(label), { target: { value } });
  await fireEvent.click(part.getByRole('button', { name: 'It hurts somebody' }));
  await saved(m.id, (s) => expect(s.actions[0]!.attack).toEqual({ kind: 'melee', damageType: 'Bludgeoning', share: 'usual', reach: 5 }));
  await set('Who it hurts', 'ranged');
  await saved(m.id, (s) => expect(s.actions[0]!.attack).toMatchObject({ kind: 'ranged', reach: 60 }));
  await set('Who it hurts', 'area');
  await saved(m.id, (s) => expect(s.actions[0]!.attack).toMatchObject({ kind: 'area', area: { shape: 'around', feet: 10 }, save: 'dex' }));
  await set('How often', 'recharge');
  await fireEvent.input(part.getByLabelText('Damage'), { target: { value: '2d6' } });
  await fireEvent.input(part.getByLabelText('DC'), { target: { value: '19' } });
  await saved(m.id, (s) => expect(s.actions[0]).toMatchObject({ often: 'recharge', attack: { own: { dice: '2d6', dc: 19 } } }));
  await fireEvent.input(part.getByLabelText('Damage'), { target: { value: '' } });
  await fireEvent.input(part.getByLabelText('DC'), { target: { value: '' } });
  await saved(m.id, (s) => expect(s.actions[0]!.attack!.own).toBeUndefined());
  await fireEvent.click(part.getByRole('button', { name: /^Remove: The attack/ }));
  await fireEvent.click(dialog().getByRole('button', { name: 'Remove' }));
  await saved(m.id, (s) => expect(s.actions).toEqual([{ id: 'a', name: 'Splosh', text: 'Wet.', often: 'recharge' }]));
});

test('parts are put in order and removed, asking first if there is something in them', async () => {
  const m = clatterjaw();
  await open(m, 'form');
  await tap('Move down: Bite');
  await saved(m.id, (s) => expect(s.actions.map((a) => a.id)).toEqual(['rattle', 'bite']));
  await tap('Remove: Dive');
  await fireEvent.click(dialog().getByRole('button', { name: 'Keep it' }));
  await tap('Add a trait');
  expect(screen.getAllByLabelText('Name').some((el) => el === document.activeElement)).toBe(true);
  await tap('Remove: Not named yet');
  expect(screen.queryByRole('dialog')).toBeNull();
  await saved(m.id, (s) => expect([s.traits, s.bonusActions]).toEqual([m.traits, m.bonusActions]));
});

test('the form opens at the part that a button is about', async () => {
  const m = misterLid({ actions: [HIS] });
  await open(m, 3);
  await tap('Change Lid Snap');
  await answer('Change its name and words');
  await heading(/^The whole form/);
  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Lid Snap' }));
});

test('the form opens at the number that a button is about', async () => {
  await open(clatterjaw(), 2);
  await tap('Change its Hit Points');
  await heading(/^The whole form/);
  expect(document.activeElement).toBe(field('Hit Points'));
});

test('hints are there until he turns them off, and none is in the way of a label', async () => {
  await open(misterLid(), 'form');
  const hints = () => document.querySelectorAll('.form-hint').length;
  expect(hints()).toBeGreaterThan(8);
  // His own Strength and Dexterity leave alone what it hits with, so the sum may not add up.
  expect(screen.getByRole('region', { name: 'Its numbers' }).textContent).toContain(
    'its bonus to hit and its damage stay as the danger gives them. Set those in each attack, under Actions.',
  );
  await tap('Hints: on');
  expect(hints()).toBe(0);
});

test('his words are shown as text in the guide and the form', async () => {
  const html = '<img src=x onerror=alert(1)>';
  const m = misterLid({ name: html, look: html, pitch: html, secret: { truth: html, tell: html, wants: html }, traits: [{ id: 't', name: html, text: html }], actions: [{ id: 'u', name: html, text: html }] });
  await open(m, 3);
  for (const n of [4, 5, 6]) {
    await goTo(m, n);
    expect(document.querySelector('[onerror]')).toBeNull();
  }
  location.hash = hrefOf(m, 'form');
  await heading(/^The whole form/);
  expect(document.querySelector('[onerror]')).toBeNull();
});

const CHANGES: [string, number | 'form', () => unknown][] = [
  ['its name in step 1', 1, () => type('What is it called?', 'Lady Lid')],
  ['its size in step 2', 2, () => pick('How big is it?', 'Huge')],
  ['a nudge in step 2', 2, () => tap('Tougher')],
  ['what it does in step 3', 3, () => tap('Vanish')],
  ['how fast it is in step 4', 4, () => pick('How fast does it walk?', 'Slowly')],
  ['its secret in step 5', 5, () => type('What does it want?', 'Soup.')],
  ['what sells it in step 6', 6, () => type('What Phineas says to sell it', 'Mind the lid.')],
  ['its secret in the form', 'form', () => type('What it wants', 'Soup.')],
  ['a nudge in the form', 'form', () => tap('Tougher')],
];
test.each(CHANGES)('a change to %s moves its date on', async (_, step, change) => {
  const m = misterLid({ look: 'A sneaky chest.' });
  await open(m, step);
  await change();
  await saved(m.id, (s) => expect(s.updatedAt > m.updatedAt).toBe(true));
  const { updatedAt: _now, ...after } = await stored(m.id);
  const { updatedAt: _then, ...before } = m;
  expect(after).not.toEqual(before);
});

test('looking at every step and the form, or typing the same again, changes nothing, its date included', async () => {
  const m = clatterjaw();
  await open(m, 1);
  await type('What is it called?', 'Clatterjaw');
  for (const n of [2, 3, 4, 5, 6]) await goTo(m, n);
  location.hash = hrefOf(m, 'form');
  await heading(/^The whole form/);
  await type('What everyone sees', m.look);
  cleanup(); // which saves whatever there is to save
  await new Promise((done) => setTimeout(done, 50));
  expect(await stored(m.id)).toEqual(m);
});

test('after a full backup, the home page says that a monster has changed', async () => {
  const m = misterLid();
  await db.writeMeta({ lastFullBackup: '2026-06-01T00:00:00.000Z' });
  await open(m, 5);
  await type('What does it want?', 'Soup.');
  await saved(m.id, (s) => expect(s.secret.wants).toBe('Soup.'));
  location.hash = '';
  await screen.findByText(/^1 thing has changed since your last full backup/);
});

test('loading an older copy of one that has changed shows which is the newer', async () => {
  const m = misterLid();
  const older = makeBackup({ characters: [], homebrew: [], monsters: [m], pictures: new Map() }, new Date(), 'all').text;
  await open(m, 'form');
  await type('What it wants', 'Soup.');
  await saved(m.id, (s) => expect(s.secret.wants).toBe('Soup.'));
  location.hash = '';
  await screen.findByRole('button', { name: 'Load a copy (restore)' });
  await fireEvent.change(field('Backup file'), { target: { files: [new File([older], 'older.json')] } });
  await screen.findByRole('dialog');
  const says = dialog().getByRole('listitem').textContent;
  expect(says).toContain(`Here: last changed ${lastChanged(await stored(m.id))}`);
  expect(says).toContain(`In the file: last changed ${lastChanged(m)}`);
  expect(lastChanged(await stored(m.id))).not.toBe(lastChanged(m));
});
