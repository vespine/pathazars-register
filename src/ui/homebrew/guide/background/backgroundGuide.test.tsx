// The background guide in the whole app: changing his mind, backgrounds it didn't make, leaving and coming back.
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter } from '../../../../character/model';
import { builtIn } from '../../../../content';
import { knackOf } from '../../../../homebrew/guide/background/knacks';
import { copyOf, newHomebrew, type Homebrew } from '../../../../homebrew/model';
import type { Background, Feature } from '../../../../rules/types';
import * as db from '../../../../storage/db';
import { App } from '../../../App';
import { resetHints } from '../../../hintsSetting';
import { reset } from '../../../unsaved';
import { forgetGuides } from '../memory';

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

function lamplighter(change: Partial<Background> = {}): Homebrew {
  const h = newHomebrew('background');
  return { ...h, updatedAt: '2026-01-01T00:00:00.000Z', item: { ...h.item, name: 'Lamplighter', ...change } } as Homebrew;
}
const withEquipment = (...texts: string[]): Partial<Background> => ({
  choices: [{
    id: 'pack', label: '', count: { 1: 1 }, kind: 'equipment',
    options: texts.map((text, i) => ({ id: `set-${i}`, name: 'AB'[i]!, text })),
  }],
});
const LAMP_TRICK: Feature = { id: 'lamp-trick', name: 'Lamp Trick', level: 1, text: 'You light a lamp from across the street.' };

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const tap = (name: string | RegExp) => fireEvent.click(button(name));
const type = (label: string, value: string) => fireEvent.input(screen.getByLabelText(label), { target: { value } });
const pressed = (name: string) => button(name).getAttribute('aria-pressed') === 'true';
const barred = (name: string) => button(name).getAttribute('aria-disabled') === 'true';
const answer = (name: string) => fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
const heading = (name: string | RegExp) => screen.findByRole('heading', { name });
const region = (name: string) => within(screen.getByRole('region', { name }));
const picked = (name: string) => region(name).queryAllByRole('listitem').map((li) => li.querySelector('strong')!.textContent);
const stored = async (id: string) => (await db.loadAll()).homebrew.find((h) => h.id === id)?.item as Background;
const saved = (id: string, check: (b: Background) => void) => waitFor(async () => check(await stored(id)));
const sets = (b: Background) => b.choices.find((c) => c.kind === 'equipment')?.options.map((o) => [o.name, o.text]);

const STEPS = ['The story', 'What they got good at', 'What it made of them', 'What they packed', 'Look it over'];
const SKILLS = 'Pick 2 skills';
const TOOL = 'Pick a tool they used';
const ABILITIES = 'Pick 3 that their old life made better';
const KNACK = 'Pick a special knack';
const PACK = 'In the pack';
const KEEPSAKE = 'One thing that only they would have';
const OWN_TOOL = 'Or write in a tool of your own';
const atStep = (n: number) => heading(`Step ${n} of 5: ${STEPS[n - 1]}`);
async function open(h: Homebrew, step: number | string = 1) {
  await db.saveHomebrew(h);
  location.hash = `#/g/${h.id}/${step}`;
  render(<App />);
}
async function goTo(h: Homebrew, step: number) {
  location.hash = `#/g/${h.id}/${step}`;
  await atStep(step);
}
async function goToForm(h: Homebrew, name: string) {
  location.hash = `#/h/${h.id}`;
  await heading(`Background: ${name}`);
}

test('from the homebrew screen: through all five steps and back, by its own buttons and the tablet’s', async () => {
  location.hash = '#/homebrew';
  render(<App />);
  await heading('Homebrew');
  const way = button('Copy one to change (background)');
  expect(document.getElementById(way.getAttribute('aria-describedby')!)!.textContent).toBe('Start from a Sage, a Soldier or another one.');
  await tap('Show me how (background)');
  expect(await atStep(1)).toBe(document.activeElement);
  for (const n of [2, 3, 4, 5]) {
    await tap('Next');
    expect(await atStep(n)).toBe(document.activeElement);
  }
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  await tap('Back');
  await atStep(4);
  for (const n of [3, 2, 1]) {
    history.back();
    await atStep(n);
  }
  // Skipping everything still leaves a background, with nothing put in it.
  const { homebrew } = await db.loadAll();
  expect(homebrew).toHaveLength(1);
  expect(homebrew[0]!.item).toMatchObject({ name: '', skills: [], tools: [], features: [], choices: [] });
});

test('a species has no fifth step, and opens its fourth', async () => {
  const h = newHomebrew('species');
  await open(h, 5);
  await heading('Step 4 of 4: Look it over');
});

test('his words tap what fits, and that comes first on the next steps', async () => {
  const h = lamplighter({ name: '' });
  await open(h);
  await atStep(1);
  await type('What was that like? Say it in your own words', 'she looked after sick animals');
  expect(['Looking after others', 'Out in the wild', 'Fighting'].map(pressed)).toEqual([true, true, false]);
  await tap('Out in the wild');
  await goTo(h, 2);
  expect(region(SKILLS).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
    'Animal Handling', 'Insight', 'Medicine', 'Persuasion', null, // More skills
  ]);
  await tap('More skills');
  expect(region(SKILLS).getAllByRole('button')).toHaveLength(18);
  await goTo(h, 1);
  expect(pressed('Out in the wild')).toBe(false);
  await saved(h.id, (b) => expect(b.description).toBe('she looked after sick animals'));
});

test('a copied background keeps every part, as he goes through every step without tapping', async () => {
  for (const original of builtIn.backgrounds) {
    const h = copyOf('background', original);
    await open(h, 1);
    for (const n of [1, 2, 3, 4, 5]) await goTo(h, n);
    expect((await db.loadAll()).homebrew.find(({ id }) => id === h.id), original.name).toEqual(h);
    await goTo(h, 1);
    await type('What were they, before they went adventuring?', 'Toll Keeper');
    await saved(h.id, (b) => expect(b, original.name).toEqual({ ...h.item, name: 'Toll Keeper' }));
    closeApp();
  }
});

test('a tool that is chosen on the sheet is left alone, and says where to change it', async () => {
  const h = copyOf('background', builtIn.backgrounds.find((b) => b.id === 'soldier')!);
  await open(h, 2);
  await atStep(2);
  expect(region(TOOL).getByText(/Each player picks that on the sheet: Gaming Set\./)).toBeDefined();
  expect(screen.queryByLabelText(OWN_TOOL)).toBeNull();
  await goTo(h, 5);
  expect(screen.getByText('You have 1 tool. Every included background gives 1.')).toBeDefined();
});

test('two skills and no more: a third says why, and one taken off makes room', async () => {
  const h = lamplighter({ description: 'a thief' });
  await open(h, 2);
  await atStep(2);
  await tap('Stealth');
  expect(screen.queryByText('That is 2 skills. Take one off to swap it.')).toBeNull();
  await tap('Deception');
  expect(picked(SKILLS)).toEqual(['Deception', 'Stealth']);
  expect(region(SKILLS).getAllByText('That is 2 skills. Take one off to swap it.')).toHaveLength(1);
  expect(barred('Acrobatics')).toBe(true);
  await tap('Acrobatics');
  expect(within(button('Acrobatics')).getByRole('status').textContent).toBe('That is 2 skills. Take one off to swap it.');
  expect(picked(SKILLS)).toEqual(['Deception', 'Stealth']);
  await tap('Take off: Deception');
  expect(document.activeElement).toBe(button('Take off: Stealth'));
  expect(barred('Acrobatics')).toBe(false);
  expect(within(button('Acrobatics')).getByRole('status').textContent).toBe('');
  await tap('Acrobatics');
  // In the order the form writes them.
  await saved(h.id, (b) => expect(b.skills).toEqual(['acrobatics', 'stealth']));
  await tap('Stealth');
  await saved(h.id, (b) => expect(b.skills).toEqual(['acrobatics']));
});

test('one tool, from a card or in his own words, however he writes it', async () => {
  const h = lamplighter({ description: 'a thief' });
  await open(h, 2);
  await atStep(2);
  await tap('Forgery Kit');
  expect(barred('Disguise Kit')).toBe(true);
  expect(screen.queryByLabelText(OWN_TOOL)).toBeNull();
  await tap('Take off: Forgery Kit');
  await type(OWN_TOOL, 'Long Pole');
  expect(picked(TOOL)).toEqual(['Long Pole']);
  expect(barred('Disguise Kit')).toBe(true);
  await saved(h.id, (b) => expect(b.tools).toEqual(['Long Pole']));
  await type(OWN_TOOL, "disguise kit");
  expect(screen.getByLabelText<HTMLInputElement>(OWN_TOOL).value).toBe('disguise kit');
  expect(pressed('Disguise Kit')).toBe(true);
  await saved(h.id, (b) => expect(b.tools).toEqual(['disguise kit']));
  await tap('Take off: Disguise Kit');
  await saved(h.id, (b) => expect(b.tools).toEqual([]));
  await tap('Disguise Kit');
  await saved(h.id, (b) => expect(b.tools).toEqual(['Disguise Kit']));
});

test('three abilities, written as the form writes them, under one id', async () => {
  const h = lamplighter({ description: 'a doctor' });
  await open(h, 3);
  await atStep(3);
  expect(within(button('Wisdom')).getByText('Fits')).toBeDefined();
  expect(within(button('Strength')).queryByText('Fits')).toBeNull();
  for (const name of ['Wisdom', 'Strength', 'Charisma']) await tap(name);
  await tap('Dexterity');
  expect(within(button('Dexterity')).getByRole('status').textContent).toBe('That is 3. Take one off to swap it.');
  await saved(h.id, (b) => expect(b.choices).toEqual([{
    id: expect.any(String), label: '', count: { 1: 3 }, maxEach: 2, kind: 'abilityBoost',
    options: [{ id: 'str', name: 'Strength' }, { id: 'wis', name: 'Wisdom' }, { id: 'cha', name: 'Charisma' }],
  }]));
  const { id } = (await stored(h.id)).choices[0]!;
  for (const name of ['Wisdom', 'Strength', 'Charisma']) await tap(`Take off: ${name}`);
  await tap('Dexterity');
  await saved(h.id, (b) => expect(b.choices).toMatchObject([{ id, options: [{ id: 'dex' }] }]));
  expect(picked(ABILITIES)).toEqual(['Dexterity']);
});

test('a knack is swapped by a tap, and only asks first when there is something to lose', async () => {
  const h = lamplighter();
  await open(h, 3);
  await atStep(3);
  await tap('Alert');
  await tap('Magic Initiate (Cleric)');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(picked(KNACK)).toEqual(['Magic Initiate (Cleric)']);
  await saved(h.id, (b) => expect(b.features).toEqual([knackOf('magic-initiate-cleric')]));
  await tap('Magic Initiate (Cleric)');
  await saved(h.id, (b) => expect(b.features).toEqual([]));
});

test.each([
  ['one of his own', LAMP_TRICK],
  ['an included one he has changed', { ...knackOf('alert'), text: 'Mine.' }],
])('%s has a button to the form, and isn’t swapped or taken off without asking', async (_, feat) => {
  const h = lamplighter({ features: [feat] });
  await open(h, 3);
  await atStep(3);
  expect(region(KNACK).getByText('Your own · Always')).toBeDefined();
  await tap('Skilled');
  await answer('Keep it');
  expect(picked(KNACK)).toEqual([feat.name]);
  await tap(`Take off: ${feat.name}`);
  await answer('Keep it');
  expect(await stored(h.id)).toEqual(h.item);
  await tap(`Change ${feat.name}`);
  await heading('Background: Lamplighter');
  expect(document.activeElement).toBe(screen.getByRole('group', { name: feat.name }));
  await goTo(h, 3);
  await tap('Skilled');
  await answer('Swap it');
  await saved(h.id, (b) => expect(b.features).toEqual([knackOf('skilled')]));
});

test('a knack of his own: the four questions, in words for a person, and kept if he thinks again', async () => {
  const h = lamplighter({ features: [LAMP_TRICK] });
  await open(h, 3);
  await atStep(3);
  await tap('My own idea');
  expect(screen.getByText('Dive behind a barrel, or bandage a friend.')).toBeDefined();
  await answer('Move or hide');
  await type('What is it called?', 'Ladder Run');
  for (const name of ['Next', 'Next', 'Add it']) await answer(name);
  expect(screen.getByRole('dialog', { name: 'Swap “Lamp Trick” for “Ladder Run”?' })).toBeDefined();
  await answer('Keep it');
  expect(picked(KNACK)).toEqual(['Lamp Trick']);
  await tap('My own idea');
  await answer('Add it');
  await answer('Swap it');
  await saved(h.id, (b) => expect(b.features).toMatchObject([{ name: 'Ladder Run' }]));
  expect(within(button('My own idea')).getByText(/^Make up something/)).toBeDefined();
});

test('two knacks, which only the form can make, are both kept until he takes one off', async () => {
  const h = lamplighter({ features: [LAMP_TRICK, knackOf('alert')] });
  await open(h, 3);
  await atStep(3);
  await tap('Skilled');
  expect(within(button('Skilled')).getByRole('status').textContent).toBe('They have 2 knacks already. Take one off to swap it.');
  expect(button('My own idea').hasAttribute('disabled')).toBe(true);
  expect(await stored(h.id)).toEqual(h.item);
  await tap('Alert');
  await saved(h.id, (b) => expect(b.features).toEqual([LAMP_TRICK]));
});

test('the shop: buying, putting back, and no more than he has', async () => {
  const h = lamplighter({ description: 'a soldier', tools: ["Thieves' Tools"] });
  await open(h, 4);
  await atStep(4);
  expect(screen.getByText('50 GP left')).toBeDefined();
  expect(screen.getByText(/^On the sheet, you choose between this pack and 50 GP/)).toBeDefined();
  await tap('Dagger');
  await saved(h.id, (b) => expect(sets(b)).toEqual([['A', 'Dagger, 48 GP'], ['B', '50 GP']]));
  const { id, options: [a, b] } = (await stored(h.id)).choices[0]!;
  // The tool from step 2 is sold too.
  await tap('Thieves’ Tools');
  await tap('Shortbow');
  expect(within(button('Shortbow')).getByRole('status').textContent).toBe('That costs 25 GP, and you have 23 GP left.');
  expect(picked(PACK)).toEqual(['Dagger', 'Thieves’ Tools']);
  await type(KEEPSAKE, 'a dragon’s milk tooth ');
  expect(screen.getByText('23 GP left')).toBeDefined();
  await saved(h.id, (saved) => expect(sets(saved)![0]).toEqual(['A', 'Dagger, Thieves’ Tools, a dragon’s milk tooth, 23 GP']));
  await tap('Put back: Dagger');
  await goTo(h, 5);
  await goTo(h, 4);
  expect(picked(PACK)).toEqual(['Thieves’ Tools']);
  expect(screen.getByLabelText<HTMLInputElement>(KEEPSAKE).value).toBe('a dragon’s milk tooth');
  await tap('Thieves’ Tools');
  await type(KEEPSAKE, '');
  // Nothing to choose but the 50 GP, and the same ids for characters who chose already.
  await saved(h.id, (saved) => expect(saved.choices[0]).toMatchObject({ id, options: [{ id: a!.id, text: '' }, { id: b!.id, text: '50 GP' }] }));
});

test('a keepsake called as something in the shop stays the keepsake', async () => {
  const h = lamplighter();
  await open(h, 4);
  await atStep(4);
  await type(KEEPSAKE, 'Rope');
  expect(screen.queryByRole('region', { name: PACK })).toBeNull();
  await goTo(h, 5);
  await goTo(h, 4);
  expect(screen.getByLabelText<HTMLInputElement>(KEEPSAKE).value).toBe('Rope');
  expect(screen.getByText('50 GP left')).toBeDefined();
});

test('equipment that he changes in the form is his own words, and the shop asks before they go', async () => {
  const h = lamplighter(withEquipment('Dagger, 48 GP', 'A goat'));
  await open(h, 4);
  await atStep(4);
  expect(picked(PACK)).toEqual(['Dagger']);
  await goToForm(h, 'Lamplighter');
  await type('Choice A', 'Dagger, 60 GP');
  await goTo(h, 4);
  const words = () => screen.getByLabelText<HTMLTextAreaElement>('What they packed');
  expect(words().value).toBe('Dagger, 60 GP');
  // It stays his words while he types, even those that the shop would know, or none.
  await type('What they packed', 'Dagger, 48 GP');
  await type('What they packed', '');
  await type('What they packed', 'A ladder');
  await tap('Use the shop instead');
  await answer('Keep it');
  expect(words().value).toBe('A ladder');
  await tap('Use the shop instead');
  await answer('Use the shop');
  // Which would not be so, with a goat for the other choice.
  expect(screen.queryByText(/^On the sheet, you choose between this pack and 50 GP/)).toBeNull();
  await tap('More things');
  await tap('Tent');
  await saved(h.id, (b) => expect(sets(b)).toEqual([['A', 'Tent, 48 GP'], ['B', 'A goat']]));
});

test('a character that uses it follows its changes, and keeps what still applies', async () => {
  const h = copyOf('background', builtIn.backgrounds.find((b) => b.id === 'criminal')!);
  const [boosts, equipment] = h.item.choices;
  const c = {
    ...newCharacter(), name: 'Bram', backgroundId: h.id,
    choices: { [`${h.id}:${boosts!.id}`]: ['dex', 'con', 'int'], [`${h.id}:${equipment!.id}`]: ['a'] },
  };
  await db.save(c);
  await open(h, 2);
  await atStep(2);
  await tap('Take off: Stealth');
  await tap('Sleight of Hand');
  await tap('More skills');
  await tap('Arcana');
  await goTo(h, 3);
  await tap('Take off: Intelligence');
  await tap('Wisdom');
  await tap('Skilled');
  await saved(h.id, (b) => expect(b.features[0]!.name).toBe('Skilled'));
  location.hash = `#/c/${c.id}`;
  await heading(/^Character sheet:/);
  const holes = within(screen.getByRole('region', { name: /Holes in the record/ })).getAllByRole('button').map((b) => b.textContent);
  expect(holes.filter((words) => /ability scores|Skilled/.test(words!))).toHaveLength(2);
  expect(holes.some((words) => /equipment/.test(words!))).toBe(false);
  expect((await db.loadAll()).characters[0]!.choices).toEqual(c.choices);
});

test.each(['', 'n'.repeat(250), '🎃'.repeat(100), '<b>Boo</b>', 'a, b,, c'])('anything typed in every box is saved and shown as it is: %s', async (typed) => {
  const h = lamplighter({ name: '' });
  await open(h);
  await atStep(1);
  await type('What were they, before they went adventuring?', typed);
  await type('What was that like? Say it in your own words', typed);
  await goTo(h, 2);
  await type(OWN_TOOL, typed);
  await goTo(h, 4);
  await type(KEEPSAKE, typed);
  await goTo(h, 5);
  const line = typed.slice(0, 200);
  expect(document.querySelector('main b')).toBeNull();
  expect(document.querySelector('.panel')!.textContent).toContain(line || 'Unnamed background');
  await saved(h.id, (b) => {
    expect(b).toMatchObject({ name: line, tools: typed === 'a, b,, c' ? ['a', 'b', 'c'] : line ? [line] : [] });
    expect(sets(b)?.[0]![1]).toBe(line ? `${line}, 50 GP` : undefined);
  });
  await goTo(h, 4);
  expect(screen.getByLabelText<HTMLInputElement>(KEEPSAKE).value).toBe(line);
  expect((await db.loadAll()).unreadableHomebrew).toEqual([]);
});

test('closing the app half-way and coming back: everything he chose is there', async () => {
  const h = lamplighter({ name: 'Thief' });
  await open(h, 2);
  await atStep(2);
  await tap('Stealth');
  await goTo(h, 4);
  await tap('Rope');
  await saved(h.id, (b) => expect(sets(b)![0]![1]).toBe('Rope, 49 GP'));
  closeApp();
  location.hash = '#/homebrew';
  render(<App />);
  await fireEvent.click(await screen.findByRole('link', { name: 'Open' }));
  await heading('Background: Thief');
  await fireEvent.click(screen.getByRole('link', { name: 'Go through it step by step' }));
  await atStep(1);
  expect(pressed('Sneaking about')).toBe(true);
  await goTo(h, 2);
  expect(picked(SKILLS)).toEqual(['Stealth']);
  await goTo(h, 4);
  expect(picked(PACK)).toEqual(['Rope']);
});

test('the last step sends him to what is missing, and makes one character', async () => {
  const h = lamplighter({ name: '', skills: ['stealth'], features: [{ ...LAMP_TRICK, name: '' }] });
  await open(h, 5);
  await atStep(5);
  const href = (name: string) => screen.getByRole('link', { name }).getAttribute('href');
  for (const [name, step] of [
    ['Give it a name', 1], ['Go to the skills', 2], ['Go to the tools', 2], ['Go to the abilities', 3], ['Go to the knack', 3], ['Go to the shop', 4],
  ] as const) expect(href(name), name).toBe(`#/g/${h.id}/${step}`);
  const make = button('Make a character with it');
  fireEvent.click(make);
  fireEvent.click(make);
  await heading(/^Character sheet:/);
  expect((await db.loadAll()).characters.map((c) => [c.backgroundId, c.speciesId, c.classId])).toEqual([[h.id, null, null]]);
});
