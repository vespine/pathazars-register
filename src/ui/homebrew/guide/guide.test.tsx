// The species guide in the whole app: changing his mind, species it didn't make, leaving and coming back.
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { builtIn } from '../../../content';
import { featureOf, IDEAS } from '../../../homebrew/guide/ideas';
import { copyOf, newHomebrew, type Homebrew } from '../../../homebrew/model';
import type { Feature, Species } from '../../../rules/types';
import * as db from '../../../storage/db';
import { App } from '../../App';
import { resetHints } from '../../hintsSetting';
import { reset } from '../../unsaved';
import { forgetGuides } from './memory';

const closeApp = () => {
  cleanup();
  reset();
  resetHints();
  forgetGuides();
};
beforeEach(async () => {
  closeApp();
  location.hash = '';
  const { characters, homebrew } = await db.loadAll();
  for (const { id } of characters) await db.remove(id);
  for (const { id } of homebrew) await db.removeHomebrew(id);
});
afterEach(() => void vi.restoreAllMocks());

const idea = (name: string) => IDEAS.find((i) => i.name === name)!;
function turnipfolk(change: Partial<Species> = {}): Homebrew {
  const h = newHomebrew('species');
  return { ...h, updatedAt: '2026-01-01T00:00:00.000Z', item: { ...h.item, name: 'Turnipfolk', ...change } } as Homebrew;
}
const ROOTED: Feature = { id: 'rooted', name: 'Rooted', level: 1, text: 'You stay put.' };

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
const pressed = (name: string) => button(name).getAttribute('aria-pressed') === 'true';
const dialog = () => within(screen.getByRole('dialog'));
const answer = (name: string) => fireEvent.click(dialog().getByRole('button', { name }));
const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
const have = () => within(screen.getByRole('region', { name: 'What you have' })).getAllByRole('listitem').map((li) => li.querySelector('strong')!.textContent);
const stored = async (id: string) => (await db.loadAll()).homebrew.find((h) => h.id === id)?.item as Species;
const saved = (id: string, check: (s: Species) => void) => waitFor(async () => check(await stored(id)));

const STEPS = ['The idea', 'The body', 'What makes it special', 'Look it over'];
const atStep = (n: number) => heading(`Step ${n} of 4: ${STEPS[n - 1]}`);
async function open(h: Homebrew, step: number | string = 1) {
  await db.saveHomebrew(h);
  location.hash = `#/g/${h.id}/${step}`;
  render(<App />);
}
async function goTo(h: Homebrew, step: number) {
  location.hash = `#/g/${h.id}/${step}`;
  await atStep(step);
}

test('from the homebrew screen: three ways to start a species, and the guide goes through its steps', async () => {
  location.hash = '#/homebrew';
  render(<App />);
  await heading('Homebrew');
  for (const [name, about] of [
    ['Show me how', 'Answer a few questions. Good for your first one.'],
    ['Copy one to change (species)', 'Start from a Dwarf, an Elf or another one.'],
    ['Start with a blank form', 'For when you know what you want.'],
  ] as const) {
    expect(document.getElementById(button(name).getAttribute('aria-describedby')!)!.textContent).toBe(about);
  }
  await tap('Show me how');
  expect(await atStep(1)).toBe(document.activeElement);
  for (const n of [2, 3, 4]) {
    await tap('Next');
    expect(await atStep(n)).toBe(document.activeElement);
    expect(location.hash).toMatch(new RegExp(`/${n}$`));
  }
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  // Skipping everything still leaves a species.
  await tap('Back');
  await atStep(3);
  expect((await db.loadAll()).homebrew).toHaveLength(1);
});

test('an unknown step is the first, and what isn’t a species opens its form', async () => {
  await open(turnipfolk(), 9);
  await atStep(1);
  const toll = newHomebrew('background');
  await db.saveHomebrew(toll);
  location.hash = `#/g/${toll.id}/3`;
  await heading('Background: Unnamed background');
  expect(location.hash).toBe(`#/h/${toll.id}`);
});

test('his words tap what fits, and what he taps or untaps himself stays so, on every step', async () => {
  const h = turnipfolk({ name: '' });
  await open(h);
  await atStep(1);
  await type('What is it like? Say it in your own words', 'a grumpy vegetable');
  expect(pressed('Like a plant')).toBe(true);
  expect(pressed('Spooky')).toBe(false);
  await tap('Like a plant');
  await tap('Spooky');
  await type('What is it called?', 'Turnip ghost');
  expect([pressed('Like a plant'), pressed('Spooky')]).toEqual([false, true]);
  await goTo(h, 3);
  expect(screen.queryByRole('button', { name: 'Sun Eater' })).toBeNull();
  await goTo(h, 1);
  expect([pressed('Like a plant'), pressed('Spooky')]).toEqual([false, true]);
  expect(screen.getByLabelText<HTMLTextAreaElement>('What is it like? Say it in your own words').value).toBe('a grumpy vegetable');
  await saved(h.id, (s) => expect(s).toMatchObject({ name: 'Turnip ghost', description: 'a grumpy vegetable' }));
});

test('an idea is added once and taken off again, without asking while it is as it was made', async () => {
  const h = turnipfolk({ description: 'a plant', features: [ROOTED] });
  await open(h, 3);
  await atStep(3);
  await tap('Sun Eater');
  expect(have()).toEqual(['Rooted', 'Sun Eater']);
  await goTo(h, 2);
  await goTo(h, 3);
  expect(pressed('Sun Eater')).toBe(true);
  await tap('Sun Eater');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(have()).toEqual(['Rooted']);
  await tap('Sun Eater');
  await tap('Take off: Sun Eater');
  await saved(h.id, (s) => expect(s.features).toEqual([ROOTED]));
});

test('an idea he has changed in the form is still his: it isn’t put back, and taking it off asks first', async () => {
  const mine: Feature = { ...featureOf(idea('Sun Eater')), text: 'Ten minutes will do.' };
  const h = turnipfolk({ description: 'a plant', features: [mine] });
  await open(h, 3);
  await atStep(3);
  expect(pressed('Sun Eater')).toBe(true);
  await tap('Sun Eater');
  await answer('Keep it');
  expect(have()).toEqual(['Sun Eater']);
  expect(await stored(h.id)).toEqual(h.item);
  await tap('Take off: Sun Eater');
  await answer('Take it off');
  await saved(h.id, (s) => expect(s.features).toEqual([]));
});

test('a renamed idea is his own, and adding the idea again leaves it alone', async () => {
  const mine: Feature = { ...featureOf(idea('Sun Eater')), name: 'Lamp Eater' };
  const h = turnipfolk({ description: 'a plant', features: [mine] });
  await open(h, 3);
  await atStep(3);
  expect(within(screen.getByRole('listitem', { name: 'Lamp Eater' })).getByText(/^Your own/)).toBeDefined();
  expect(pressed('Sun Eater')).toBe(false);
  await tap('Sun Eater');
  await saved(h.id, (s) => expect(s.features).toEqual([mine, { ...featureOf(idea('Sun Eater')), id: expect.any(String) }]));
});

test('what Mighty Breath breathes is picked as it is added', async () => {
  const h = turnipfolk({ description: 'magical' });
  await open(h, 3);
  await atStep(3);
  await tap('Mighty Breath');
  await answer('Cancel');
  expect(pressed('Mighty Breath')).toBe(false);
  await tap('Mighty Breath');
  await answer('Cold');
  expect(document.activeElement).toBe(button('Mighty Breath'));
  await saved(h.id, (s) => expect(s.features[0]!.text).toContain('1d10 Cold damage'));
  await tap('Mighty Breath');
  expect(screen.queryByRole('dialog')).toBeNull();
  await saved(h.id, (s) => expect(s.features).toEqual([]));
});

test('a copied species keeps every part the guide doesn’t know', async () => {
  for (const original of builtIn.species) {
    const h = copyOf('species', original);
    await open(h, 1);
    for (const n of [1, 2, 3, 4]) await goTo(h, n);
    expect(await stored(h.id), original.name).toEqual(h.item);
    await goTo(h, 1);
    await type('What is it called?', 'Lamplighter');
    await goTo(h, 2);
    await fireEvent.click(screen.getByRole('radio', { name: '25 feet' }));
    await saved(h.id, (s) => expect(s, original.name).toEqual({ ...h.item, name: 'Lamplighter', speed: 25 }));
    closeApp();
  }
});

test('a size, speed or type that isn’t on a card is on one of its own, and can be gone back to', async () => {
  const h = turnipfolk({ size: 'Small or Medium', speed: 45, creatureType: 'Vegetable' });
  await open(h, 2);
  await atStep(2);
  const chosen = () => screen.getAllByRole<HTMLInputElement>('radio').filter((r) => r.checked).map((r) => document.getElementById(r.getAttribute('aria-labelledby')!)!.textContent);
  expect(chosen()).toEqual(['Small or Medium', '45 feet', 'Vegetable']);
  await fireEvent.click(screen.getByRole('radio', { name: 'Humanoid' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Small' }));
  await saved(h.id, (s) => expect(s).toMatchObject({ size: 'Small', speed: 45, creatureType: 'Humanoid' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Vegetable' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Small or Medium' }));
  await saved(h.id, (s) => expect(s).toEqual(h.item));
});

test('leaving half-way and coming back later: everything he chose is there', async () => {
  const h = turnipfolk({ name: '' });
  await open(h);
  await atStep(1);
  await type('What is it called?', 'Turnipfolk');
  await type('What is it like? Say it in your own words', 'a scary plant');
  await goTo(h, 3);
  await tap('Creepy');
  await waitFor(async () => expect((await stored(h.id)).features).toHaveLength(1));
  closeApp();
  location.hash = '#/homebrew';
  render(<App />);
  await fireEvent.click(await screen.findByRole('link', { name: 'Open' }));
  await heading('Species: Turnipfolk');
  await fireEvent.click(screen.getByRole('link', { name: 'Go through it step by step' }));
  await atStep(1);
  expect([pressed('Spooky'), pressed('Like a plant')]).toEqual([true, true]);
  await goTo(h, 3);
  expect(pressed('Creepy')).toBe(true);
});

const HURT = 'Hurt or stop an enemy';
const nameBox = () => dialog().getByLabelText<HTMLInputElement>('What is it called?');
const wordsBox = () => dialog().getByLabelText<HTMLTextAreaElement>('What does it do?');

test('his own idea: four questions, with a beginning to finish and the limit that suits it', async () => {
  const h = turnipfolk();
  await open(h, 3);
  await atStep(3);
  await tap('My own idea');
  await answer(HURT);
  await fireEvent.input(nameBox(), { target: { value: 'Turnip Toss' } });
  await answer('As a Bonus Action, you...');
  expect(wordsBox().value).toBe('As a Bonus Action, you ');
  await fireEvent.input(wordsBox(), { target: { value: 'As a Bonus Action, you throw a turnip.' } });
  await answer('Next');
  expect(dialog().getByRole<HTMLInputElement>('radio', { name: /^A few times a day/ }).checked).toBe(true);
  expect(dialog().getByText('Good for this').closest('label')!.textContent).toContain('A few times a day');
  await answer('Next');
  await fireEvent.click(dialog().getByRole('radio', { name: 'Good at a skill' }));
  await fireEvent.change(dialog().getByLabelText('Which skill?'), { target: { value: 'athletics' } });
  await answer('Add it');
  expect(have()).toEqual(['Turnip Toss']);
  await saved(h.id, (s) => expect(s.features).toEqual([{
    id: expect.any(String), name: 'Turnip Toss', level: 1, text: 'As a Bonus Action, you throw a turnip.',
    effects: [{ kind: 'training', training: { skills: ['athletics'] } }],
    tracker: { id: expect.any(String), name: '', mode: 'uses', max: 'proficiencyBonus', shortRest: 0, longRest: 'all' },
  }]));
  // The next one starts afresh.
  await tap('My own idea');
  await answer(HURT);
  expect(nameBox().value).toBe('');
});

test('his own idea is kept when the box is closed by mistake, and when he goes back in it', async () => {
  const h = turnipfolk();
  await open(h, 3);
  await atStep(3);
  await tap('My own idea');
  await answer(HURT);
  await fireEvent.input(wordsBox(), { target: { value: 'I throw' } });
  await answer('Next');
  await answer('Back');
  expect(wordsBox().value).toBe('I throw');
  await fireEvent.click(screen.getByRole('dialog')); // the backdrop
  expect(screen.queryByRole('dialog')).toBeNull();
  await goTo(h, 2);
  await goTo(h, 3);
  await tap('My own idea');
  expect(wordsBox().value).toBe('I throw');
  // Another answer to the first question changes the limit that suits it.
  await answer('Back');
  await answer('Move or hide');
  await answer('Next');
  expect(dialog().getByRole<HTMLInputElement>('radio', { name: /^Always/ }).checked).toBe(true);
});

test.each(['', 'n'.repeat(250), '🎃'.repeat(100), '<b>Boo</b>'])('anything typed in every box is saved and shown as it is: %s', async (typed) => {
  const h = turnipfolk({ name: '' });
  await open(h);
  await atStep(1);
  await type('What is it called?', typed);
  await type('What is it like? Say it in your own words', typed);
  await goTo(h, 3);
  await tap('My own idea');
  await answer('Something else');
  await fireEvent.input(nameBox(), { target: { value: typed } });
  await fireEvent.input(wordsBox(), { target: { value: typed } });
  await answer('Next');
  await answer('Next');
  await answer('Add it');
  const name = typed.slice(0, 200);
  expect(have()).toEqual([name || 'Not named yet']);
  await goTo(h, 4);
  expect(document.querySelector('main b')).toBeNull();
  expect(document.querySelector('.panel')!.textContent).toContain(name || 'Unnamed species');
  await saved(h.id, (s) => expect(s.features).toMatchObject([{ name, text: typed }]));
  expect((await db.loadAll()).unreadableHomebrew).toEqual([]);
});

test('the last step shows what each remark is about, and none of them stops him', async () => {
  const punch: Feature = { id: 'punch', name: 'Fire Punch', level: 1, text: 'You deal 2d6 Fire damage.' };
  const h = turnipfolk({ description: 'a grumpy vegetable', size: 'Small', speed: 45, features: [punch, featureOf(idea('Long Legs'))] });
  await open(h, 4);
  await atStep(4);
  // As the sheet works it out.
  expect(document.querySelector('.panel')!.textContent).toMatch(/Turnipfolk.*“a grumpy vegetable”.*Humanoid.*Small.*50 feet.*Fire Punch.*Long Legs/s);
  const link = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
  expect(link('Go to the traits')).toBe(`#/g/${h.id}/3`);
  expect(link('Change the Speed')).toBe(`#/g/${h.id}/2`);
  expect(link('Open the whole form')).toBe(`#/h/${h.id}`);
});

test('a trait without a name is given one in the form, which opens at it', async () => {
  await open(turnipfolk({ features: [ROOTED, { ...ROOTED, id: 'nameless', name: '' }] }), 4);
  await atStep(4);
  await tap('Give it a name');
  await heading('Species: Turnipfolk');
  expect(document.activeElement).toBe(screen.getByRole('group', { name: 'Not named yet' }));
});

test('a limit can be picked where the remark is, changed again, and taken back', async () => {
  const punch: Feature = { id: 'punch', name: 'Fire Punch', level: 1, text: 'You deal 2d6 Fire damage.' };
  const h = turnipfolk({ features: [punch, ROOTED] });
  await open(h, 4);
  await atStep(4);
  const remark = () => within(screen.getByRole('listitem', { name: 'Fire Punch' }));
  const radio = (name: string) => remark().getByRole<HTMLInputElement>('radio', { name });
  expect(radio('Always').checked).toBe(true);
  expect(remark().getByText('Good for this').closest('label')!.textContent).toContain('A few times a day');
  await fireEvent.click(radio('A few times a day'));
  expect(remark().getByText('Fire Punch can be used a few times a day. Good choice.')).toBeDefined();
  await saved(h.id, (s) => expect(s.features[0]!.tracker).toMatchObject({ max: 'proficiencyBonus', longRest: 'all' }));
  const { id } = (await stored(h.id)).features[0]!.tracker!;
  await fireEvent.click(radio('Once a day'));
  expect(remark().getByText('Fire Punch can be used once a day. Good choice.')).toBeDefined();
  // The same boxes, so that a character's ticks stay.
  await saved(h.id, (s) => expect(s.features[0]!.tracker).toMatchObject({ id, max: 1 }));
  await fireEvent.click(radio('Always'));
  expect(remark().getByText(/Strong things usually have a limit/)).toBeDefined();
  await saved(h.id, (s) => expect(s).toEqual(h.item));
  await fireEvent.click(radio('A few times a day'));
  await goTo(h, 3);
  await goTo(h, 4);
  expect(screen.queryByRole('listitem', { name: 'Fire Punch' })).toBeNull();
});

test('a trait that comes later says from which level', async () => {
  await open(turnipfolk({ features: [featureOf(idea('Take Wing')), ROOTED] }), 4);
  await atStep(4);
  expect([...document.querySelectorAll('.looked-over summary')].map((s) => s.textContent)).toEqual([
    'Take Wing Once a day · From level 5', 'Rooted Always',
  ]);
});

test('a copied species: what is picked on the sheet, and whose each trait is', async () => {
  const h = copyOf('species', builtIn.species.find((s) => s.id === 'goliath')!);
  const [first] = h.item.features;
  await open(h, 4);
  await atStep(4);
  expect(screen.getByText(`You pick on the sheet: ${first!.name}.`)).toBeDefined();
  await goTo(h, 3);
  const row = screen.getByRole('listitem', { name: first!.name });
  expect(row.querySelector('small')!.textContent).toBe('Copied · A few times a day');
});

test('a skill still to be picked is pointed out, and he can go on without', async () => {
  await open(turnipfolk(), 3);
  await atStep(3);
  await tap('My own idea');
  await answer('Move or hide');
  await answer('Next');
  await answer('Next');
  await fireEvent.click(dialog().getByRole('radio', { name: 'Good at a skill' }));
  const line = 'Pick one, or nothing will change on the sheet.';
  expect(dialog().getByText(line)).toBeDefined();
  await fireEvent.change(dialog().getByLabelText('Which skill?'), { target: { value: 'stealth' } });
  expect(dialog().queryByText(line)).toBeNull();
  await fireEvent.change(dialog().getByLabelText('Which skill?'), { target: { value: '' } });
  await answer('Add it');
  expect(have()).toEqual(['Not named yet']);
});

test('a character can be made with it, once', async () => {
  const h = turnipfolk({ features: [ROOTED] });
  await open(h, 4);
  await atStep(4);
  const make = button('Make a character with it');
  fireEvent.click(make);
  fireEvent.click(make);
  await heading(/^Character sheet:/);
  expect(screen.getByLabelText<HTMLSelectElement>('Species').value).toBe(h.id);
  expect((await db.loadAll()).characters.map((c) => c.speciesId)).toEqual([h.id]);
});

test('says so when it can’t be saved', async () => {
  const h = turnipfolk();
  await open(h);
  await atStep(1);
  vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
  await type('What is it called?', 'Lamplighter');
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Not saved\./);
  expect(button('Post a copy (backup)')).toBeDefined();
});
