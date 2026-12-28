// The class and subclass forms in the whole app, and what they do to a character.
import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { beforeEach, describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../character/model';
import { buildLibrary, builtIn } from '../../content';
import { byId } from '../../content/testHelpers';
import { copyOf, newHomebrew, parseHomebrew, type Homebrew } from '../../homebrew/model';
import { derive } from '../../rules/derive';
import type { ClassDef, Feature, Subclass } from '../../rules/types';
import * as db from '../../storage/db';
import { App } from '../App';
import { reset } from '../unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  const { characters, homebrew } = await db.loadAll();
  for (const { id } of characters) await db.remove(id);
  for (const { id } of homebrew) await db.removeHomebrew(id);
});

type Found = { getByLabelText: typeof screen.getByLabelText };
const button = (name: string | RegExp, where: Pick<typeof screen, 'getByRole'> = screen) => where.getByRole('button', { name });
const tap = (name: string | RegExp, where?: Pick<typeof screen, 'getByRole'>) => fireEvent.click(button(name, where));
const type = (label: string, value: string, where: Found = screen) =>
  fireEvent.input(where.getByLabelText(label), { target: { value } });
const pick = (label: string, value: string, where: Found = screen) =>
  fireEvent.change(where.getByLabelText(label), { target: { value } });
const group = (name: string) => within(screen.getByRole('group', { name }));
const region = (name: string) => within(screen.getByRole('region', { name }));
const dialog = () => within(screen.getByRole('dialog'));
const level = (n: number) => within(screen.getByRole('listitem', { name: `Level ${n}` }));
/** The names of the features listed at a level. */
const at = (n: number) => level(n).queryAllByRole('button').filter((b) => b.hasAttribute('aria-expanded') && b.id.startsWith('open-')).map((b) => b.textContent);
const stored = async (id: string) => (await db.loadAll()).homebrew.find((h) => h.id === id)!;

async function start(hash: string, heading: string | RegExp) {
  location.hash = hash;
  render(<App />);
  await screen.findByRole('heading', { name: heading });
}
async function goTo(hash: string, heading: string | RegExp) {
  location.hash = hash;
  await screen.findByRole('heading', { name: heading });
}

const SCORES = { str: 10, dex: 14, con: 12, int: 10, wis: 10, cha: 10 };
const player = (change: Partial<Character>): Character => ({ ...newCharacter(), name: 'Bram', baseScores: SCORES, ...change });

const named = (h: Homebrew, name: string, change: object = {}): Homebrew =>
  ({ ...h, item: { ...h.item, name, ...change } }) as Homebrew;
const tollKeeper = () => named(copyOf('class', byId(builtIn.classes, 'rogue')), 'Toll Keeper');
const FIREBURST: Feature = {
  id: 'fireburst', name: 'Fireburst', level: 3, text: 'A burst of light.',
  tracker: { id: 'fireburst', name: '', mode: 'uses', max: 3, shortRest: 0, longRest: 'all' },
};
const lamplighter = (classId = 'fighter') =>
  named(newHomebrew('subclass'), 'Lamplighter', { classId, features: [FIREBURST, { id: 'glow', name: 'Glow', level: 7, text: '' }] });

/** Whatever was done in the form, what is stored can be loaded again. */
async function expectSound(id: string) {
  const h = await stored(id);
  expect(parseHomebrew(JSON.parse(JSON.stringify(h)))).toEqual({ ok: true, value: h });
}

describe('a blank class', () => {
  test('with only a name works on a sheet', async () => {
    await start('#/homebrew', 'Homebrew');
    await tap('Make a new class');
    await screen.findByRole('heading', { name: 'Class: Unnamed class' });
    const id = decodeURIComponent(location.hash.slice('#/h/'.length));
    await type('Name', 'Toll Keeper', region('About the class'));
    const bram = player({ classId: id, level: 20 });
    await db.save(bram);
    await goTo(`#/c/${bram.id}`, /Bram/);
    expect(screen.getByLabelText<HTMLSelectElement>('Class').selectedOptions[0]!.textContent).toBe('Toll Keeper');
    // 8 and 1 for Constitution, then 19 levels of 5 and 1.
    expect(screen.getByRole('group', { name: 'Hit Point maximum' }).textContent).toContain('123');
    expect(document.body.textContent).not.toMatch(/NaN|undefined/);
    expect(screen.getByRole('link', { name: 'Make your own class' }).getAttribute('href')).toBe('#/homebrew');
  });

  test('everything about it can be filled in', async () => {
    const h = newHomebrew('class');
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Class: Unnamed class');
    await pick('Hit Die', '12');
    for (const name of ['Strength', 'Charisma']) await fireEvent.click(group('Saving throws').getByLabelText(name));
    expect(group('Saving throws').getByLabelText<HTMLInputElement>('Wisdom').disabled).toBe(true);
    await type('Weapons', 'Simple weapons, Nets');
    for (const name of ['Light armour', 'Shields']) await fireEvent.click(group('Armour').getByLabelText(name));
    await type('Tools', 'Abacus');
    await type('How many skills to pick', '3');
    for (const name of ['Stealth', 'Arcana']) await fireEvent.click(group('Skills to pick from').getByLabelText(name));
    // He asked for more than he ticked.
    expect(screen.getByText('Only 2 are ticked, so the sheet asks for 2.')).toBeDefined();
    await tap('Add a choice of equipment');
    await type('Choice A', 'A gate');
    await tap('Add suggested scores');
    await type('Charisma', '15', group('Suggested scores'));
    await type('Strength', '99', group('Suggested scores'));
    expect(group('Suggested scores').getByText('Use a whole number from 1 to 20')).toBeDefined();

    await waitFor(async () => expect((await stored(h.id)).item).toHaveProperty('suggestedScores'));
    const id = expect.stringMatching(/^[0-9a-f-]{36}$/);
    await waitFor(async () => expect((await stored(h.id)).item).toEqual({
      ...h.item,
      hitDie: 12, fixedHp: 7, saves: ['str', 'cha'], weapons: ['Simple weapons', 'Nets'], armor: ['light'], shields: true, tools: ['Abacus'],
      suggestedScores: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
      choices: [
        { id, label: '', count: { 1: 3 }, kind: 'skill', options: [{ id: 'arcana', name: 'Arcana' }, { id: 'stealth', name: 'Stealth' }] },
        { id, label: '', count: { 1: 1 }, kind: 'equipment', options: [{ id, name: 'A', text: 'A gate' }] },
      ],
    }));
    await expectSound(h.id);
    const sheet = derive(player({ classId: h.id }), buildLibrary([await stored(h.id)]));
    expect(sheet.choices.filter((c) => c.key.startsWith(h.id)).map((c) => [c.choice.label, c.count])).toEqual([
      ['Unnamed class skills', 2], ['Unnamed class starting equipment', 1],
    ]);
  });

  test('the usual parts are added at their usual levels', async () => {
    const h = newHomebrew('class');
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Class: Unnamed class');
    await tap('Subclass choice');
    expect(at(3)).toEqual(['Subclass']);
    // There can only be one.
    expect(screen.queryByRole('button', { name: 'Subclass choice' })).toBeNull();
    for (let i = 0; i < 5; i++) await tap('Raise ability scores');
    await tap('Extra Attack');
    expect([4, 8, 12, 16, 19].map((n) => at(n).length)).toEqual([1, 1, 1, 1, 1]);
    expect(at(5)).toEqual(['Extra Attack']);
    await waitFor(async () => expect((await stored(h.id)).item.features).toHaveLength(7));
    await expectSound(h.id);
    const lib = buildLibrary([await stored(h.id), lamplighter(h.id)]);
    const sheet = derive(player({ classId: h.id, level: 4 }), lib);
    const mine = sheet.holes.filter((x) => x.choiceKey?.startsWith(h.id));
    expect(mine.map((x) => [x.label, x.missing])).toEqual([['Subclass', 1], ['Ability Score Improvement (level 4)', 2]]);
    expect(sheet.choices.find((c) => c.choice.kind === 'subclass')!.choice.options.map((o) => o.name)).toEqual(['Lamplighter']);
  });
});

describe('a copied Rogue', () => {
  test('is made from the list, with nothing lost or changed by opening its features', async () => {
    await start('#/homebrew', 'Homebrew');
    await tap('Copy one to change (class)');
    await tap('Rogue', dialog());
    await screen.findByRole('heading', { name: 'Class: Rogue (copy)' });
    const id = decodeURIComponent(location.hash.slice('#/h/'.length));
    const before = await stored(id);
    expect(at(3)).toEqual(['Rogue Subclass', 'Steady Aim']);
    expect(screen.getByText(/It also offers the subclasses of the Rogue\./)).toBeDefined();
    for (const f of before.item.features) {
      await fireEvent.click(document.getElementById(`open-${f.id}`)!);
      expect(screen.getByRole('button', { name: 'Done' })).toBeDefined();
    }
    await type('Name', 'Toll Keeper', region('About the class'));
    await waitFor(async () => expect((await stored(id)).item.name).toBe('Toll Keeper'));
    expect((await stored(id)).item).toEqual({ ...before.item, name: 'Toll Keeper' });
  });

  test('every level shows what grows, at its value there', async () => {
    const h = tollKeeper();
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Class: Toll Keeper');
    expect([1, 2, 3, 4, 20].map((n) => level(n).getByText(/^Extra damage:/).textContent)).toEqual([
      'Extra damage: 1d6', 'Extra damage: 1d6', 'Extra damage: 2d6', 'Extra damage: 2d6', 'Extra damage: 10d6',
    ]);
  });

  test('Sneak Attack renamed and changed gives the new values, and picks are kept', async () => {
    const h = tollKeeper();
    const bram = player({ classId: h.id, level: 5, choices: { [`${h.id}:expertise`]: ['stealth'], [`${h.id}:skills`]: ['stealth'] } });
    await db.saveHomebrew(h);
    await db.save(bram);
    await start(`#/h/${h.id}`, 'Class: Toll Keeper');
    await tap('Sneak Attack', level(1));
    await type('Name', 'Toll', group('Sneak Attack'));
    await type('Level 5', '9d6', group('Toll'));
    expect(level(5).getByText('Extra damage: 9d6')).toBeDefined();
    await tap('Done', group('Toll'));
    expect(document.activeElement).toBe(button('Toll', level(1)));
    expect(screen.queryByRole('group', { name: 'Toll' })).toBeNull();
    await tap('Expertise', level(1));
    await type('Name', 'Best at it', group('Expertise'));

    await goTo(`#/c/${bram.id}`, /Bram/);
    expect([...document.querySelectorAll('summary')].map((s) => s.textContent)).toContain('Toll Extra damage: 9d6');
    expect(button(/^Best at it Stealth/)).toBeDefined();
    await expectSound(h.id);
  });

  test('can still be a Thief', () => {
    const h = tollKeeper();
    const sheet = derive(player({ classId: h.id, level: 3, choices: { [`${h.id}:subclass`]: ['thief'] } }), buildLibrary([h]));
    expect(sheet.features.map((f) => f.feature.name)).toContain('Fast Hands');
  });

  test('the parts of an option that the form has no fields for are said, and kept', async () => {
    const h = tollKeeper();
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Class: Toll Keeper');
    await tap('Epic Boon', level(19));
    const boon = within(group('Epic Boon').getByRole('group', { name: 'Option 3' }));
    expect(boon.getByText(/^Also has its own pick: Boon of Fate ability score \(Strength, .*Charisma\)\.$/)).toBeDefined();
    await type('Name', 'Boon of Tolls', boon);
    await waitFor(async () => expect(JSON.stringify((await stored(h.id)).item)).toContain('Boon of Tolls'));
    const options = (item: ClassDef) => item.features.find((f) => f.id === 'epic-boon')!.choices![0]!.options;
    const now = options((await stored(h.id)).item as ClassDef);
    expect(now).toEqual(options(h.item as ClassDef).map((o) => (o.id === 'fate' ? { ...o, name: 'Boon of Tolls' } : o)));
  });
});

describe('the level table', () => {
  const setUp = async () => {
    const h = tollKeeper();
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Class: Toll Keeper');
    return h;
  };

  test('a feature moved from level 3 to 5 is hidden at 4, and keeps its ids', async () => {
    const h = await setUp();
    await tap('Steady Aim', level(3));
    await pick('Level', '5', group('Steady Aim'));
    expect(at(3)).toEqual(['Rogue Subclass']);
    expect(at(5)).toContain('Steady Aim');
    // Still open, with the focus where it was.
    expect(document.activeElement).toBe(group('Steady Aim').getByLabelText('Level'));
    await waitFor(async () => expect((await stored(h.id)).item.features.find((f) => f.id === 'steady-aim')!.level).toBe(5));
    const names = async (n: number) =>
      derive(player({ classId: h.id, level: n }), buildLibrary([await stored(h.id)])).features.map((f) => f.feature.name);
    expect(await names(4)).not.toContain('Steady Aim');
    expect(await names(5)).toContain('Steady Aim');
  });

  test('a level in the name of a feature follows it', async () => {
    await setUp();
    await tap('Ability Score Improvement (level 8)', level(8));
    await pick('Level', '9', group('Ability Score Improvement (level 8)'));
    expect(at(9)).toEqual(['Ability Score Improvement (level 9)']);
  });

  test('a new feature is added at its level with the focus in its name, and removing it goes back there', async () => {
    const h = await setUp();
    await tap('Add a feature at level 6');
    expect(document.activeElement).toBe(group('Not named yet').getByLabelText('Name'));
    await tap('Remove: Not named yet');
    expect(document.activeElement).toBe(button('Add a feature at level 6'));
    expect(at(6)).toEqual([]);
    await tap('Add a feature at level 6');
    await type('Name', 'Evasion', group('Not named yet')); // there is another at level 7
    await waitFor(async () => expect((await stored(h.id)).item.features.at(-1)).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/), name: 'Evasion', level: 6, text: '',
    }));
    await expectSound(h.id);
  });

  test('only one feature is open at a time, and its button closes it', async () => {
    await setUp();
    await tap('Sneak Attack', level(1));
    await tap('Evasion', level(7));
    expect(screen.queryByRole('group', { name: 'Sneak Attack' })).toBeNull();
    expect(button('Evasion', level(7)).getAttribute('aria-expanded')).toBe('true');
    await tap('Evasion', level(7));
    expect(screen.queryByRole('group', { name: 'Evasion' })).toBeNull();
  });

  test('a subclass choice taken out by mistake can be put back, and characters have their subclass again', async () => {
    const h = await setUp();
    const bram = player({ classId: h.id, level: 3, choices: { [`${h.id}:subclass`]: ['thief'] } });
    const features = async () => derive(bram, buildLibrary([await stored(h.id)])).features.map((f) => f.feature.name);
    await tap('Rogue Subclass', level(3));
    await tap('Remove: Rogue Subclass');
    await tap('Remove', dialog());
    await waitFor(async () => expect(await features()).not.toContain('Fast Hands'));
    await tap('Subclass choice');
    await waitFor(async () => expect(await features()).toContain('Fast Hands'));
  });

  test('a class with no features at all', async () => {
    const h = named(tollKeeper(), 'Toll Keeper', { features: [] });
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Class: Toll Keeper');
    for (let n = 1; n <= 20; n++) expect(at(n)).toEqual([]);
    expect(derive(player({ classId: h.id, level: 20 }), buildLibrary([h])).features).toEqual([]);
  });
});

describe('a subclass', () => {
  test('of the Fighter is offered at level 3, with its features at the right levels', async () => {
    const h = lamplighter('');
    await db.saveHomebrew(h);
    await start(`#/h/${h.id}`, 'Subclass: Lamplighter');
    const classes = screen.getByLabelText<HTMLSelectElement>('Which class it belongs to');
    expect([...classes.querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Included']);
    await fireEvent.change(classes, { target: { value: 'fighter' } });
    expect(screen.queryByRole('button', { name: 'Subclass choice' })).toBeNull();
    await waitFor(async () => expect((await stored(h.id)).item).toMatchObject({ classId: 'fighter' }));

    const lib = buildLibrary([await stored(h.id)]);
    const at = (n: number) => derive(player({ classId: 'fighter', level: n, choices: { 'fighter:subclass': [h.id] } }), lib);
    const offers = (n: number) => at(n).choices.find((c) => c.choice.kind === 'subclass')?.choice.options.map((o) => o.name);
    expect([offers(2), offers(3)]).toEqual([undefined, ['Champion', 'Lamplighter']]);
    const own = (n: number) => at(n).features.filter((f) => f.sourceName === 'Lamplighter').map((f) => f.feature.name);
    expect([own(2), own(3), own(6), own(7)]).toEqual([[], ['Fireburst'], ['Fireburst'], ['Fireburst', 'Glow']]);
    expect(at(3).features.find((f) => f.feature.name === 'Fireburst')!.tracker!.max).toBe(3);
  });

  test('can be made from where it is picked', async () => {
    const bram = player({ classId: 'fighter', level: 3 });
    await db.save(bram);
    await start(`#/c/${bram.id}`, /Bram/);
    await tap('Fighter subclass');
    expect(dialog().getByRole('link', { name: 'Make your own subclass' }).getAttribute('href')).toBe('#/homebrew');
  });

  test('says so when its class has none to pick', async () => {
    const h = named(newHomebrew('class'), 'Toll Keeper', {
      features: [{ id: 's', name: 'Path', level: 1, text: '', choices: [{ id: 's', label: '', count: { 1: 1 }, kind: 'subclass', options: [] }] }],
    });
    const bram = player({ classId: h.id });
    await db.saveHomebrew(h);
    await db.save(bram);
    await start(`#/c/${bram.id}`, /Bram/);
    await tap('Path');
    expect(dialog().getByText('This class has no subclasses yet.')).toBeDefined();
  });

  test('keeps its record when its class is deleted, and says which class is missing', async () => {
    const cls = named(newHomebrew('class'), 'Toll Keeper');
    const sub = lamplighter(cls.id);
    const bram = player({ classId: cls.id });
    await db.saveHomebrew(cls);
    await db.saveHomebrew(sub);
    await db.save(bram);
    await start('#/homebrew', 'Homebrew');
    const entry = (name: string) => within(screen.getByRole('listitem', { name }));
    expect(entry('Lamplighter').getByText('Belongs to: Toll Keeper')).toBeDefined();
    await tap('Delete', entry('Toll Keeper'));
    await screen.findByRole('dialog');
    expect(dialog().getByRole('heading').textContent).toBe(
      "Delete Toll Keeper? 1 character uses it: Bram. They will keep their other choices. 1 subclass belongs to it: Lamplighter. It stays, but will need another class. This can't be undone unless you have a backup.",
    );
    await tap('Delete', dialog());
    const missing = "Belongs to: Toll Keeper, which isn't in the register any more.";
    await waitFor(() => expect(entry('Lamplighter').getByText(missing)).toBeDefined());
    expect(await stored(sub.id)).toEqual(sub);

    await goTo(`#/h/${sub.id}`, 'Subclass: Lamplighter');
    expect(await screen.findByText(/^It belongs to Toll Keeper, which isn't in the register any more\./)).toBeDefined();
    expect((screen.getByLabelText('Which class it belongs to') as HTMLSelectElement).value).toBe(cls.id);

    // Back from a backup, all is as it was.
    await db.saveHomebrew(cls);
    await goTo('#/homebrew', 'Homebrew');
    await waitFor(() => expect(entry('Lamplighter').getByText('Belongs to: Toll Keeper')).toBeDefined());
  });
});

test('a copied Elf says what the Wood Elf also changes', async () => {
  const h = copyOf('species', byId(builtIn.species, 'elf'));
  await db.saveHomebrew(h);
  await start(`#/h/${h.id}`, 'Species: Elf (copy)');
  expect(group('Elven Lineage').getByText('Also changes: Speed +5.')).toBeDefined();
  expect(group('Elven Lineage').getByText(/can't be changed here/)).toBeDefined();
});

test('a copied Fighter keeps the rule that no style is picked twice, and says so', async () => {
  const h = copyOf('class', byId(builtIn.classes, 'fighter'));
  await db.saveHomebrew(h);
  await start(`#/h/${h.id}`, 'Class: Fighter (copy)');
  await tap('Fighting Style', level(1));
  const style = group('Fighting Style');
  expect(style.getByText('Also changes: Armour Class +1, while wearing armour.')).toBeDefined();
  expect(style.getByText(/can't be picked again/)).toBeDefined();
  await tap('Add an option', style);
  await waitFor(async () => {
    const [choice] = (await stored(h.id)).item.features[0]!.choices!;
    expect(choice).toMatchObject({ distinct: 'fighting-style' });
    expect(choice!.options).toHaveLength(5);
  });
});

test('a long list of options is folded away until he asks for it', async () => {
  const h = copyOf('class', byId(builtIn.classes, 'fighter'));
  await db.saveHomebrew(h);
  await start(`#/h/${h.id}`, 'Class: Fighter (copy)');
  await tap('Weapon Mastery', level(1));
  expect(screen.queryByRole('group', { name: 'Option 1' })).toBeNull();
  const n = h.item.features.find((f) => f.id === 'weapon-mastery')!.choices![0]!.options.length;
  await tap(`Show all ${n} options`);
  expect(screen.getByRole('group', { name: `Option ${n}` })).toBeDefined();
});

test('a copied subclass belongs to the same class', () => {
  expect((copyOf('subclass', byId(builtIn.subclasses, 'thief')).item as Subclass).classId).toBe('rogue');
});
