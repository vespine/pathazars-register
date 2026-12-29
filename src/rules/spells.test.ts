import { describe, expect, it } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { builtIn } from '../content';
import { FULL_SLOTS, HALF_SLOTS, PACT_SLOTS } from '../content/srd52/shared/slots';
import { byId } from '../content/testHelpers';
import { editPicks } from './choices';
import { derive, rest } from './derive';
import type { Choice, ContentItem, Effect, Feature, Library, Option, Spell, SpellFilter } from './types';

// Made-up spells. The name is the id, so that a test can be read at a glance.
const spell = (id: string, level: number, lists: string[], more: Partial<Spell> = {}): Spell => ({
  id, name: id, level, lists, school: 'evocation', time: 'Action', range: 'Self', components: 'V',
  duration: 'Instantaneous', text: 'Turnips.', edition: '5.5e', source: 'homebrew', ...more,
});
const spells: Spell[] = [
  spell('glow', 0, ['lamp', 'toll']),
  spell('hum', 0, ['lamp']),
  spell('ring', 0, ['toll']),
  spell('ask', 1, ['lamp'], { ritual: true, school: 'divination' }),
  spell('bolt', 1, ['lamp']),
  spell('coin', 1, ['toll'], { ritual: true }),
  spell('dig', 1, ['lamp', 'toll']),
  spell('ember', 2, ['lamp']),
  spell('fog', 2, ['lamp'], { school: 'conjuration' }),
  spell('gale', 3, ['lamp']),
];

const feature = (id: string, more: Partial<Feature> = {}): Feature => ({ id, name: `${id} feature`, level: 1, text: '', ...more });
const choice = (id: string, more: Partial<Choice> = {}): Choice => ({
  id, label: id, count: { 1: 1 }, kind: 'plain', options: [], ...more,
});
const option = (id: string, more: Partial<Option> = {}): Option => ({ id, name: `${id} option`, ...more });
const spellChoice = (id: string, count: number, filter: Partial<SpellFilter> = {}, more: Partial<Choice> = {}): Choice =>
  choice(id, { kind: 'spell', count: { 1: count }, spells: { lists: { 1: ['lamp'] }, min: 1, max: 'slots', ...filter }, ...more });

const casting: Feature = feature('casting', {
  spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' },
  choices: [spellChoice('cantrips', 1, { min: 0, max: 0 }), spellChoice('prepared', 3)],
});

type Parts = Partial<Pick<ContentItem, 'features' | 'choices'>>;
/** A Lamplighter and a Turnipfolk with these parts, and nothing else that has a choice. */
const lib = (cls: Parts = { features: [casting] }, species: Parts = {}): Library => ({
  ...builtIn,
  spells,
  common: [],
  subclasses: [],
  classes: [{ ...byId(builtIn.classes, 'barbarian'), id: 'lamp', name: 'Lamplighter', saves: ['int'], choices: [], features: [], ...cls }],
  species: [{ ...byId(builtIn.species, 'dwarf'), id: 'turnip', name: 'Turnipfolk', choices: [], features: [], ...species }],
});
const hero = (choices: Character['choices'] = {}, more: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  level: 5, classId: 'lamp', speciesId: 'turnip', choices,
  baseScores: { str: 10, dex: 10, con: 10, int: 18, wis: 12, cha: 16 },
  ...more,
});

const active = (c: Character, l: Library, key: string) => derive(c, l).choices.find((a) => a.key === key)!;
const offered = (c: Character, l: Library, key: string) => active(c, l, key).choice.options.map((o) => o.id);
const holes = (c: Character, l: Library) =>
  Object.fromEntries(derive(c, l).holes.filter((h) => h.choiceKey).map((h) => [h.id, h.missing]));
/** One visit to a picker: each edit turns the picks that count into what he ticks next. */
function visit(c: Character, l: Library, key: string, ...edits: ((chosen: string[]) => string[])[]): Character {
  for (const edit of edits) {
    const a = active(c, l, key);
    c = { ...c, choices: { ...c.choices, [key]: editPicks(c, a, edit(a.chosen)) } };
  }
  return c;
}
const tick = (id: string) => (chosen: string[]) => [...chosen, id];
/** How a pick he took back is stored. */
const back = (id: string) => `taken-back:${id}`;
const untick = (id: string) => (chosen: string[]) => chosen.toSpliced(chosen.lastIndexOf(id), 1);
const only = (id: string) => () => [id];
const known = (c: Character, l: Library) => derive(c, l).spells.map((s) => s.spell.id);
const found = (c: Character, l: Library, id: string) => derive(c, l).spells.filter((s) => s.spell.id === id);

describe('a caster’s numbers', () => {
  it('works out the save DC and the attack', () => {
    const c = hero({ 'lamp:prepared': ['bolt'] });
    expect(derive(c, lib()).castings).toEqual([{
      key: 'lamp:casting', sourceName: 'Lamplighter', ability: 'int', dc: 15, attack: 7, restore: 'long',
      slots: [
        { key: 'lamp:casting/slots-1', level: 1, max: 4, used: 0 },
        { key: 'lamp:casting/slots-2', level: 2, max: 3, used: 0 },
        { key: 'lamp:casting/slots-3', level: 3, max: 2, used: 0 },
      ],
    }]);
    expect(derive(c, lib()).spells).toEqual([{
      key: 'lamp:prepared/bolt', spell: byId(spells, 'bolt'), from: 'casting feature', ability: 'int', dc: 15, attack: 7,
      always: false,
    }]);
  });

  it('has neither while the score is missing', () => {
    const c = hero({ 'lamp:prepared': ['bolt'] }, { baseScores: { ...hero().baseScores, int: null } });
    const sheet = derive(c, lib());
    expect(sheet.castings[0]).toMatchObject({ ability: 'int', dc: null, attack: null });
    expect(sheet.spells[0]).toMatchObject({ ability: 'int', dc: null, attack: null });
  });

  it('is empty for someone who casts nothing', () => {
    expect(derive(hero(), lib({}))).toMatchObject({ castings: [], spells: [], book: [] });
  });
});

describe('slots', () => {
  const slots = (table: typeof FULL_SLOTS, level: number) => {
    const l = lib({ features: [feature('casting', { spellcasting: { ability: 'int', slots: table, restore: 'long' } })] });
    return derive(hero({}, { level }), l).castings[0]!.slots.map((s) => [s.level, s.max]);
  };

  it('come from the tables', () => {
    expect(slots(FULL_SLOTS, 1)).toEqual([[1, 2]]);
    expect(slots(FULL_SLOTS, 3)).toEqual([[1, 4], [2, 2]]);
    expect(slots(FULL_SLOTS, 20)).toEqual([[1, 4], [2, 3], [3, 3], [4, 3], [5, 3], [6, 2], [7, 2], [8, 1], [9, 1]]);
    expect(slots(HALF_SLOTS, 1)).toEqual([[1, 2]]);
    expect(slots(HALF_SLOTS, 5)).toEqual([[1, 4], [2, 2]]);
    expect(slots(HALF_SLOTS, 20)).toEqual([[1, 4], [2, 3], [3, 3], [4, 3], [5, 2]]);
  });

  it('of a pact are all of one level', () => {
    expect([1, 2, 3, 20].map((level) => slots(PACT_SLOTS, level))).toEqual([[[1, 1]], [[1, 2]], [[2, 2]], [[5, 4]]]);
  });

  it('are missing before the first level that has any', () => {
    const l = lib({ features: [feature('casting', { spellcasting: { ability: 'int', slots: { 6: { 1: 2 } }, restore: 'long' } })] });
    expect(derive(hero(), l).castings[0]!.slots).toEqual([]);
  });

  it('can’t be spent past their maximum', () => {
    const c = hero({}, { level: 1, trackersUsed: { 'lamp:casting/slots-1': 9, 'lamp:casting/slots-2': 1 } });
    expect(derive(c, lib()).castings[0]!.slots).toEqual([{ key: 'lamp:casting/slots-1', level: 1, max: 2, used: 2 }]);
  });

  it('come back after the right rest', () => {
    const l = lib(undefined, {
      features: [feature('pact', { spellcasting: { ability: 'cha', slots: PACT_SLOTS, restore: 'short' } })],
    });
    const c = hero({}, { trackersUsed: { 'lamp:casting/slots-1': 3, 'lamp:casting/slots-3': 2, 'turnip:pact/slots-3': 1, other: 4 } });
    expect(rest(c, 'short', l).trackersUsed).toMatchObject({
      'lamp:casting/slots-1': 3, 'lamp:casting/slots-3': 2, 'turnip:pact/slots-3': 0, other: 4,
    });
    // Also of a level that he has no slots of now.
    const lower = { ...c, level: 1 };
    expect(rest(lower, 'short', l).trackersUsed).toMatchObject({ 'lamp:casting/slots-3': 2, 'turnip:pact/slots-3': 0 });
    expect(rest(lower, 'long', l).trackersUsed).toMatchObject({ 'lamp:casting/slots-3': 0, 'turnip:pact/slots-3': 0, other: 4 });
    expect(rest(c, 'long', l).trackersUsed).toMatchObject({
      'lamp:casting/slots-1': 0, 'lamp:casting/slots-3': 0, 'turnip:pact/slots-3': 0, other: 4,
    });
  });
});

describe('what a spell choice offers', () => {
  const offers = (filter: Partial<SpellFilter>, level = 5, more: Partial<Choice> = {}) =>
    offered(hero({}, { level }), lib({ features: [casting, feature('more', { choices: [spellChoice('more', 1, filter, more)] })] }), 'lamp:more');

  it('follows the slots', () => {
    expect(offers({}, 1)).toEqual(['ask', 'bolt', 'dig']);
    expect(offers({}, 3)).toEqual(['ask', 'bolt', 'dig', 'ember', 'fog']);
    expect(offers({ min: 0 }, 1)).toEqual(['glow', 'hum', 'ask', 'bolt', 'dig']);
    // A higher level than his slots, as in Mystic Arcanum.
    expect(offers({ min: 3, max: 3 }, 1)).toEqual(['gale']);
  });

  it('gives ids and names only', () => {
    expect(active(hero(), lib(), 'lamp:cantrips').choice.options).toEqual([{ id: 'glow', name: 'glow' }, { id: 'hum', name: 'hum' }]);
  });

  it('follows the lists of his level, each spell once', () => {
    const lists = { 1: ['lamp'], 5: ['lamp', 'toll', 'no-such-class'] };
    expect(offers({ lists, max: 1 }, 4)).toEqual(['ask', 'bolt', 'dig']);
    expect(offers({ lists, max: 1 }, 5)).toEqual(['ask', 'bolt', 'coin', 'dig']);
    expect(offers({ lists: { 9: ['lamp'] } })).toEqual([]);
  });

  it('adds single spells, ones that are missing left out', () => {
    expect(offers({ lists: {}, also: ['coin', 'gone', 'ring'], max: 1 })).toEqual(['coin']);
    expect(offers({ also: ['coin'], max: 1 })).toEqual(['ask', 'bolt', 'coin', 'dig']);
  });

  it('keeps to schools and rituals', () => {
    expect(offers({ schools: ['divination', 'conjuration'] })).toEqual(['ask', 'fog']);
    expect(offers({ lists: { 1: ['lamp', 'toll'] }, ritual: true })).toEqual(['ask', 'coin']);
    expect(offers({ also: ['coin'], schools: ['divination'] })).toEqual(['ask']);
  });

  it('keeps to a casting time', () => {
    const l = lib({ features: [casting, feature('more', { choices: [spellChoice('more', 1, { time: 'Action' })] })] });
    l.spells = spells.map((s) => (s.id === 'bolt' ? { ...s, time: '1 minute' } : s));
    expect(offered(hero({}, { level: 1 }), l, 'lamp:more')).toEqual(['ask', 'dig']);
  });

  it('is nothing without a filter, or without slots', () => {
    expect(offers({}, 5, { spells: undefined })).toEqual([]);
    const none = lib({ features: [feature('more', { choices: [spellChoice('more', 1)] })] });
    expect(offered(hero(), none, 'lamp:more')).toEqual([]);
  });
});

describe('picks', () => {
  it('above his slots stop counting, and return with the level', () => {
    const picks = ['bolt', 'ember', 'dig'];
    const at = (level: number) => hero({ 'lamp:prepared': picks }, { level });
    expect(known(at(3), lib())).toEqual(['bolt', 'dig', 'ember']);
    expect(known(at(1), lib())).toEqual(['bolt', 'dig']);
    expect(holes(at(1), lib())['lamp:prepared']).toBe(1);
    expect(at(1).choices['lamp:prepared']).toEqual(picks);
  });

  it('that no longer exist are ignored', () => {
    const c = hero({ 'lamp:prepared': ['gone', 'constructor', 'bolt'] });
    expect(known(c, lib())).toEqual(['bolt']);
    expect(holes(c, lib())['lamp:prepared']).toBe(2);
  });

  it('are listed by level, then by name', () => {
    const c = hero({ 'lamp:cantrips': ['hum'], 'lamp:prepared': ['ember', 'dig', 'ask'] });
    expect(known(c, lib())).toEqual(['hum', 'ask', 'dig', 'ember']);
  });

  it('don’t count when he always has the spell', () => {
    const c = hero({ 'lamp:prepared': ['bolt', 'ask', 'dig'] });
    const l = lib({ features: [casting, feature('gift', { level: 3, effects: [{ kind: 'spells', spells: { 3: ['bolt'] } }] })] });
    expect(active(c, l, 'lamp:prepared')).toMatchObject({ chosen: ['ask', 'dig'], unavailable: ['bolt'] });
    expect(holes(c, l)['lamp:prepared']).toBe(1);
    expect(found(c, l, 'bolt')).toMatchObject([{ key: 'lamp:gift/bolt', from: 'gift feature', ability: 'int', always: true }]);
    // Before the gift, the pick is there.
    expect(holes({ ...c, level: 2 }, l)['lamp:prepared']).toBeUndefined();
  });

  it('of the same cantrip can’t be made in two places', () => {
    const species = { features: [feature('song', {
      effects: [{ kind: 'spellAbility', ability: 'cha' }], choices: [spellChoice('song', 1, { min: 0, max: 0 })],
    })] } satisfies Parts;
    const c = hero({ 'turnip:song': ['glow'], 'lamp:cantrips': ['glow'] });
    expect(found(c, lib(undefined, species), 'glow')).toMatchObject([{ from: 'song feature', ability: 'cha', dc: 14, attack: 6 }]);
    expect(active(c, lib(undefined, species), 'lamp:cantrips')).toMatchObject({ chosen: [], unavailable: ['glow'] });
    expect(active(c, lib(undefined, species), 'turnip:song').unavailable).toEqual([]);
  });

  it('are never asked for by an optional choice', () => {
    const l = lib({ features: [casting, feature('more', { choices: [spellChoice('more', 99, {}, { optional: true })] })] });
    expect(holes(hero({ 'lamp:more': ['bolt'] }), l)['lamp:more']).toBeUndefined();
    expect(known(hero({ 'lamp:more': ['bolt'] }), l)).toEqual(['bolt']);
  });
});

describe('a list that runs out', () => {
  // The lamp list has two cantrips, glow and hum.
  const cantrips = (id: string, count: number) => spellChoice(id, count, { min: 0, max: 0 });
  const l = lib({ choices: [cantrips('some', 1), cantrips('more', 2)] });

  it('asks for no more than is left', () => {
    const c = hero({ 'lamp:some': ['glow'], 'lamp:more': ['hum'] });
    expect(active(c, l, 'lamp:more')).toMatchObject({ count: 1, chosen: ['hum'], unavailable: ['glow'] });
    expect(holes(c, l)).toEqual({});
    expect(holes(hero({ 'lamp:some': ['glow'] }), l)).toEqual({ 'lamp:more': 1 });
    expect(holes(hero(), l)).toEqual({ 'lamp:some': 1, 'lamp:more': 2 });
  });

  it('keeps asking when it is empty for another reason', () => {
    expect(holes(hero(), lib({ choices: [spellChoice('high', 2)] }))).toEqual({ 'lamp:high': 2 });
    const marks = spellChoice('marks', 2, { min: 0, max: 0, among: 'known' });
    expect(holes(hero({ 'lamp:some': ['glow'] }), lib({ choices: [cantrips('some', 1), marks] }))).toEqual({ 'lamp:marks': 2 });
  });
});

describe('spells he always has', () => {
  it('come at their levels, and those that don’t exist are left out', () => {
    const effects: Effect[] = [{ kind: 'spells', spells: { 1: ['hum', 'gone'], 3: ['ember'], 9: ['gale'] } }];
    const l = lib({ features: [casting, feature('gift', { effects })] });
    expect(known(hero({}, { level: 1 }), l)).toEqual(['hum']);
    expect(known(hero(), l)).toEqual(['hum', 'ember']);
  });

  it('from two sources each keep their own ability', () => {
    const gift = (ability: 'cha' | 'wis') =>
      ({ features: [feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['bolt'] } }, { kind: 'spellAbility', ability }] })] });
    expect(found(hero(), lib(gift('cha'), gift('wis')), 'bolt').map((s) => [s.key, s.ability, s.dc])).toEqual([
      ['turnip:gift/bolt', 'wis', 12], ['lamp:gift/bolt', 'cha', 14],
    ]);
  });

  it('are there once when one source gives them twice, free casting included', () => {
    const effects: Effect[] = [
      { kind: 'spells', spells: { 1: ['bolt'], 3: ['bolt'] } },
      { kind: 'spells', spells: { 1: ['bolt'] }, free: 'atWill' },
    ];
    expect(found(hero(), lib({ features: [feature('gift', { effects })] }), 'bolt')).toMatchObject([{ always: true, free: 'atWill' }]);
  });

  it('that he can only cast at will can still be prepared, to cast in other ways', () => {
    const l = lib({ features: [casting, feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['glow', 'bolt'] }, free: 'atWill' }] })] });
    const c = hero({ 'lamp:prepared': ['bolt'] });
    expect(active(c, l, 'lamp:prepared')).toMatchObject({ chosen: ['bolt'], unavailable: [] });
    expect(found(c, l, 'bolt').map((s) => [s.from, s.always, s.free])).toEqual([
      ['gift feature', false, 'atWill'], ['casting feature', false, undefined],
    ]);
    // A cantrip is always at will, so knowing it is all there is.
    expect(found(c, l, 'glow')).toMatchObject([{ always: true }]);
    expect(active(c, l, 'lamp:cantrips').unavailable).toEqual(['glow']);
  });

  it('that he can only cast a few times without a slot can be prepared too, if they say so', () => {
    const free = { uses: 1, shortRest: 0, longRest: 'all' } as const;
    const gives = (more: object) => lib({ features: [casting, feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['glow', 'bolt'] }, free, ...more }] })] });
    const c = hero({ 'lamp:prepared': ['bolt'] });
    expect(active(c, gives({ onlyFree: true }), 'lamp:prepared')).toMatchObject({ chosen: ['bolt'], unavailable: [] });
    expect(found(c, gives({ onlyFree: true }), 'bolt')).toMatchObject([
      { from: 'gift feature', always: false, free: { max: 1 } }, { from: 'casting feature', always: false },
    ]);
    expect(found(c, gives({ onlyFree: true }), 'glow')).toMatchObject([{ always: true }]);
    // Without that it is always prepared, as most say.
    expect(active(c, gives({}), 'lamp:prepared')).toMatchObject({ chosen: [], unavailable: ['bolt'] });
    expect(found(c, gives({}), 'bolt')).toMatchObject([{ from: 'gift feature', always: true }]);
  });

  it('carry the note on their casting', () => {
    const l = lib({ features: [feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['bolt'] }, free: 'atWill', note: 'Only on yourself.' }] })] });
    expect(found(hero(), l, 'bolt')).toMatchObject([{ free: 'atWill', freeNote: 'Only on yourself.' }]);
  });

  it('that he learns and can cast at will is his already', () => {
    const effects: Effect[] = [
      { kind: 'spells', spells: { 1: ['bolt'] } },
      { kind: 'spells', spells: { 1: ['bolt'] }, free: 'atWill' },
    ];
    const l = lib({ features: [casting, feature('gift', { effects })] });
    expect(active(hero({ 'lamp:prepared': ['bolt'] }), l, 'lamp:prepared')).toMatchObject({ chosen: [], unavailable: ['bolt'] });
  });
});

describe('the ability of a spell', () => {
  const abilities = choice('ability', {
    options: [option('int', { effects: [{ kind: 'spellAbility', ability: 'int' }] }), option('cha', { effects: [{ kind: 'spellAbility', ability: 'cha' }] })],
  });
  const gives = (id: string): Effect => ({ kind: 'spells', spells: { 1: [id] } });
  const abilityOf = (c: Character, l: Library, id: string) => found(c, l, id).map((s) => s.ability);

  it('is the one picked in the same feature, and unknown until then', () => {
    const species: Parts = { features: [
      feature('line', { choices: [choice('line', { options: [option('red', { effects: [gives('bolt')] })] }), abilities] }),
      feature('other', { effects: [gives('ember')] }),
    ] };
    const picked = { 'turnip:line': ['red'] };
    expect(found(hero({ ...picked, 'turnip:ability': ['cha'] }), lib(undefined, species), 'bolt')).toMatchObject([
      { key: 'turnip:line/red/bolt', from: 'red option', ability: 'cha', dc: 14, attack: 6, always: true },
    ]);
    // Even though his class has an ability of its own.
    expect(found(hero(picked), lib(undefined, species), 'bolt')).toMatchObject([{ ability: null, dc: null, attack: null }]);
    // Another feature falls back to the class.
    expect(abilityOf(hero(picked), lib(undefined, species), 'ember')).toEqual(['int']);
    expect(abilityOf(hero(picked), lib({}, species), 'ember')).toEqual([null]);
  });

  it('is its own option’s, never that of another option of the same choice', () => {
    const l = lib({ features: [casting, feature('gifts', { choices: [choice('gifts', {
      count: { 1: 3 },
      options: [
        option('plain', { effects: [gives('ember')] }),
        option('wise', { effects: [gives('bolt'), { kind: 'spellAbility', ability: 'wis' }] }),
        option('taught', { choices: [spellChoice('learn', 1, { min: 0, max: 0 }), abilities] }),
      ],
    })] })] });
    const c = hero({
      'lamp:gifts': ['taught', 'wise', 'plain'],
      'lamp:gifts/taught/learn': ['glow'], 'lamp:gifts/taught/ability': ['cha'],
    });
    expect(abilityOf(c, l, 'ember')).toEqual(['int']);
    expect(abilityOf(c, l, 'bolt')).toEqual(['wis']);
    expect(found(c, l, 'glow')).toMatchObject([{ key: 'lamp:gifts/taught/learn/glow', from: 'taught option', ability: 'cha' }]);
    expect(abilityOf({ ...c, choices: { ...c.choices, 'lamp:gifts/taught/ability': [] } }, l, 'glow')).toEqual([null]);
  });

  it('is that of the item’s own spellcasting before the class’s', () => {
    const pact = feature('pact', { spellcasting: { ability: 'cha', slots: PACT_SLOTS, restore: 'short' } });
    const species: Parts = { features: [pact, feature('gift', { effects: [gives('bolt')] })], choices: [spellChoice('own', 1)] };
    const c = hero({ 'turnip:own': ['dig'], 'lamp:prepared': ['ask'] });
    expect(['bolt', 'dig', 'ask'].map((id) => abilityOf(c, lib(undefined, species), id))).toEqual([['cha'], ['cha'], ['int']]);
    expect(found(c, lib(undefined, species), 'dig')[0]!.from).toBe('Turnipfolk');
  });

  it('is the one picked for the whole item, in every feature that sets none of its own', () => {
    const own = feature('own', { effects: [gives('ember'), { kind: 'spellAbility', ability: 'wis' }] });
    const species: Parts = { features: [feature('gift', { effects: [gives('bolt')] }), own], choices: [abilities] };
    const l = lib({ features: [casting] }, species);
    const c = hero({ 'turnip:ability': ['cha'], 'lamp:prepared': ['ask'] });
    expect(['bolt', 'ember', 'ask'].map((id) => abilityOf(c, l, id))).toEqual([['cha'], ['wis'], ['int']]);
    expect(abilityOf(hero(), l, 'bolt')).toEqual([null]);
  });
});

describe('a spellbook', () => {
  const l = lib({ features: [
    feature('casting', {
      spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' },
      // Listed before the book, which still comes first.
      choices: [spellChoice('prepared', 2, { among: 'book' }), spellChoice('book', 3, {}, { book: true })],
    }),
    feature('copied', { choices: [spellChoice('copied', 99, {}, { book: true, optional: true })] }),
    feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['dig'] } }] }),
  ] });
  const c = hero({ 'lamp:book': ['bolt', 'ember', 'dig'], 'lamp:copied': ['ember', 'gale'], 'lamp:prepared': ['bolt', 'gale'] });

  it('is what prepared spells are picked from', () => {
    expect(offered(c, l, 'lamp:prepared')).toEqual(['bolt', 'dig', 'ember', 'gale']);
    expect(active(c, l, 'lamp:prepared')).toMatchObject({ chosen: ['bolt', 'gale'], unavailable: ['dig'] });
    expect(known(c, l)).toEqual(['bolt', 'dig', 'gale']);
    expect(derive(c, l).book.map((s) => s.id)).toEqual(['ember']);
  });

  it('holds each spell once', () => {
    expect(active(c, l, 'lamp:copied')).toMatchObject({ chosen: ['gale'], unavailable: ['bolt', 'dig', 'ember'] });
    expect(holes(c, l)).toEqual({});
  });

  it('takes a prepared spell with it, and brings it back', () => {
    const without = { ...c, choices: { ...c.choices, 'lamp:book': ['ember', 'dig'] } };
    expect(active(without, l, 'lamp:prepared').chosen).toEqual(['gale']);
    expect(holes(without, l)).toEqual({ 'lamp:book': 1, 'lamp:prepared': 1 });
  });
});

describe('marking spells he knows', () => {
  const mark = spellChoice('mark', 1, { min: 0, max: 0, among: 'known' });
  const l = lib({ features: [
    feature('marks', { choices: [mark, { ...mark, id: 'again' }] }),
    casting,
    feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['hum', 'ring'] } }] }),
  ] });
  const c = hero({ 'lamp:cantrips': ['glow'], 'lamp:mark': ['glow'], 'lamp:again': ['glow'] });

  it('offers those from any source, and gives none', () => {
    expect(offered(c, l, 'lamp:mark')).toEqual(['glow', 'hum']);
    expect(active(c, l, 'lamp:mark')).toMatchObject({ chosen: ['glow'], unavailable: [] });
    expect(active(c, l, 'lamp:again')).toMatchObject({ chosen: ['glow'], unavailable: [] });
    expect(active(c, l, 'lamp:cantrips')).toMatchObject({ chosen: ['glow'], unavailable: ['hum'] });
    expect(found(c, l, 'glow').map((s) => s.key)).toEqual(['lamp:cantrips/glow']);
  });

  it('lapses with the spell', () => {
    const lost = { ...c, choices: { ...c.choices, 'lamp:cantrips': [] } };
    expect(active(lost, l, 'lamp:mark').chosen).toEqual([]);
    expect(known(lost, l)).toEqual(['hum', 'ring']);
  });
});

describe('casting without a slot', () => {
  const l = lib({ features: [
    casting,
    feature('gift', { effects: [
      { kind: 'spells', spells: { 1: ['bolt'] }, free: { uses: 2, shortRest: 1, longRest: 'all' } },
      { kind: 'spells', spells: { 1: ['ember'] }, free: { uses: { proficiencyBonus: true }, shortRest: 0, longRest: 'all' } },
      { kind: 'spells', spells: { 1: ['fog'] }, free: { uses: { byLevel: { 3: 1, 5: 4 } }, shortRest: 'all', longRest: 'all' } },
      { kind: 'spells', spells: { 1: ['ask'] }, free: 'atWill' },
      { kind: 'spells', spells: { 1: ['gale'] }, free: { uses: { ability: 'int', min: 1 }, shortRest: 0, longRest: 1 } },
    ] }),
    feature('mastery', { choices: [spellChoice('mastery', 1, {}, { free: { uses: 1, shortRest: 'all', longRest: 'all' } })] }),
    feature('lines', { choices: [choice('line', { options: [option('red', {
      effects: [{ kind: 'spells', spells: { 1: ['coin'] }, free: { uses: 1, shortRest: 0, longRest: 'all' } }],
    })] })] }),
  ] });
  const used = {
    'lamp:gift/free-bolt': 7, 'lamp:gift/free-ember': 3, 'lamp:gift/free-fog': 2, 'lamp:gift/free-gale': 3,
    'lamp:mastery/free-dig': 1, 'lamp:line/free-coin': 1,
  };
  const c = hero({ 'lamp:mastery': ['dig'], 'lamp:line': ['red'] }, { trackersUsed: used });
  const free = (who: Character, id: string) => found(who, l, id)[0]!.free;

  it('has its own uses, never spent past the maximum', () => {
    expect(free(c, 'bolt')).toMatchObject({ key: 'lamp:gift/free-bolt', max: 2, used: 2 });
    expect(free(c, 'ember')).toMatchObject({ max: 3, used: 3 });
    expect(free(c, 'fog')).toMatchObject({ max: 4, used: 2 });
    expect(free(c, 'ask')).toBe('atWill');
    expect(free(c, 'dig')).toMatchObject({ key: 'lamp:mastery/free-dig', max: 1, used: 1 });
    expect(free(c, 'coin')).toMatchObject({ key: 'lamp:line/free-coin', max: 1, used: 1 });
  });

  it('is left out with no uses, and has no maximum while its score is missing', () => {
    expect(free({ ...c, level: 1 }, 'fog')).toBeUndefined();
    expect(free({ ...c, baseScores: { ...c.baseScores, int: null } }, 'gale')).toMatchObject({ max: null, used: 3 });
  });

  it('comes back as each rest says', () => {
    expect(rest(c, 'short', l).trackersUsed).toMatchObject({
      'lamp:gift/free-bolt': 1, 'lamp:gift/free-ember': 3, 'lamp:gift/free-fog': 0, 'lamp:gift/free-gale': 3,
      'lamp:mastery/free-dig': 0, 'lamp:line/free-coin': 1,
    });
    expect(rest(c, 'long', l).trackersUsed).toMatchObject({
      'lamp:gift/free-bolt': 0, 'lamp:gift/free-ember': 0, 'lamp:gift/free-fog': 0, 'lamp:gift/free-gale': 2,
      'lamp:mastery/free-dig': 0, 'lamp:line/free-coin': 0,
    });
  });

  it('comes back for spells he doesn’t have at the moment, but not on someone else’s sheet', () => {
    const later: Effect = { kind: 'spells', spells: { 9: ['bolt'] }, free: { uses: 1, shortRest: 'all', longRest: 'all' } };
    const long: Effect = { kind: 'spells', spells: { 9: ['ember'] }, free: { uses: 1, shortRest: 0, longRest: 'all' } };
    const both = lib({ features: [
      feature('gift', { effects: [later, long] }),
      feature('sign', { choices: [spellChoice('sign', 1, { max: 1 }, { free: { uses: 1, shortRest: 'all', longRest: 'all' } })] }),
    ] });
    const who = hero({ 'lamp:sign': ['dig'] }, { trackersUsed: {
      'lamp:gift/free-bolt': 1, 'lamp:gift/free-ember': 1, 'lamp:sign/free-ask': 1, 'monk:gift/free-bolt': 1, 'monk:casting/slots-1': 1,
    } });
    expect(rest(who, 'short', both).trackersUsed).toEqual({
      'lamp:gift/free-bolt': 0, 'lamp:gift/free-ember': 1, 'lamp:sign/free-ask': 0, 'monk:gift/free-bolt': 1, 'monk:casting/slots-1': 1,
    });
    expect(rest(who, 'long', both).trackersUsed).toMatchObject({
      'lamp:gift/free-ember': 0, 'monk:gift/free-bolt': 1, 'monk:casting/slots-1': 1,
    });
  });

  it('isn’t written by a rest that restores none', () => {
    const over = hero({}, { trackersUsed: { 'lamp:gift/free-ember': 9 } });
    expect(rest(over, 'short', l).trackersUsed).toEqual({ 'lamp:gift/free-ember': 9 });
  });
});

describe('picks that are always prepared', () => {
  // Listed after the ordinary ones, which still give way.
  const l = lib({ features: [
    casting,
    feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['ask'] } }] }),
    feature('mastery', { level: 5, choices: [spellChoice('mastery', 2, {}, { always: true }), spellChoice('more', 1, {}, { always: true })] }),
  ] });
  const c = hero({ 'lamp:prepared': ['bolt', 'dig', 'ember'], 'lamp:mastery': ['bolt'], 'lamp:more': ['fog'] });

  it('come before the others, whose pick opens up again', () => {
    expect(found(c, l, 'bolt')).toMatchObject([{ key: 'lamp:mastery/bolt', always: true }]);
    expect(found(c, l, 'dig')).toMatchObject([{ key: 'lamp:prepared/dig', always: false }]);
    expect(active(c, l, 'lamp:prepared')).toMatchObject({ chosen: ['dig', 'ember'], unavailable: ['ask', 'bolt', 'fog'] });
    expect(holes(c, l)['lamp:prepared']).toBe(1);
    expect(active({ ...c, level: 4 }, l, 'lamp:prepared').chosen).toEqual(['bolt', 'dig', 'ember']);
  });

  it('can be made of a spell he has prepared, but not of one he always has', () => {
    expect(active(c, l, 'lamp:mastery').unavailable).toEqual(['ask', 'fog']);
  });
});

describe('an edit keeps the picks that don’t count for now', () => {
  const KEY = 'lamp:prepared';

  it('from a list he has lost', () => {
    const l = lib({ features: [feature('casting', {
      spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' },
      choices: [spellChoice('prepared', 3, { lists: { 1: ['lamp'], 10: ['lamp', 'toll'] } })],
    })] });
    const c = visit(hero({ [KEY]: ['coin', 'bolt', 'dig'] }, { level: 9 }), l, KEY, untick('dig'), tick('fog'));
    expect(c.choices[KEY]).toEqual(['bolt', 'fog', 'coin']);
    expect(active({ ...c, level: 10 }, l, KEY).chosen).toEqual(['bolt', 'fog', 'coin']);
  });

  it('above his slots, those beyond the count included', () => {
    const c = visit(hero({ [KEY]: ['ember', 'bolt', 'dig', 'ask'] }, { level: 1 }), lib(), KEY, untick('bolt'));
    expect(c.choices[KEY]).toEqual(['ember', back('bolt'), 'dig', 'ask']);
    expect(active(c, lib(), KEY).chosen).toEqual(['dig', 'ask']);
  });

  it('that he has from elsewhere, or that left his book', () => {
    const gift = lib({ features: [casting, feature('gift', { level: 3, effects: [{ kind: 'spells', spells: { 1: ['bolt'] } }] })] });
    const c = visit(hero({ [KEY]: ['bolt', 'dig', 'ask'] }), gift, KEY, untick('dig'));
    expect(c.choices[KEY]).toEqual(['bolt', back('dig'), 'ask']);

    const book = lib({ features: [{ ...casting, choices: [
      spellChoice('book', 2, {}, { book: true }), spellChoice('prepared', 2, { among: 'book' }),
    ] }] });
    let w = hero({ 'lamp:book': ['bolt', 'dig'], [KEY]: ['bolt', 'dig'] });
    w = visit(w, book, 'lamp:book', untick('bolt'), tick('fog'));
    w = visit(w, book, KEY, untick('dig'));
    expect(w.choices[KEY]).toEqual(['bolt', back('dig')]);
  });

  it('for want of the option they need, even in the same visit', () => {
    const TRICKS = 'lamp:tricks';
    const l = lib({ features: [feature('tricks', { choices: [choice('tricks', { count: { 1: 3 }, options: [
      option('blade'), option('sharper', { needs: 'blade' }), option('late', { level: 7 }), option('mask'), option('sight'),
    ] })] })] });
    const start = hero({ [TRICKS]: ['blade', 'late', 'sharper', 'mask'] });
    const off = visit(start, l, TRICKS, untick('blade'), tick('sight'));
    expect(active(off, l, TRICKS).chosen).toEqual(['sight', 'mask']);
    expect(off.choices[TRICKS]).toEqual(expect.arrayContaining(['sharper', 'late']));
    // With no room left for what came back, it waits on.
    const on = visit(off, l, TRICKS, tick('blade'));
    expect(active(on, l, TRICKS).chosen).toEqual(['blade', 'sight', 'mask']);
    expect(active(visit(on, l, TRICKS, untick('sight')), l, TRICKS).chosen).toEqual(['blade', 'mask']);
    expect(active(visit(off, l, TRICKS, untick('sight'), tick('blade')), l, TRICKS).chosen).toEqual(['blade', 'sharper', 'mask']);
  });

  it('in a choice of one, where the newer pick stays', () => {
    const one = lib({ features: [{ ...casting, choices: [spellChoice('one', 1)] }] });
    const c = visit(hero({ 'lamp:one': ['gale'] }, { level: 1 }), one, 'lamp:one', only('bolt'), only('dig'));
    expect(c.choices['lamp:one']).toEqual(['dig', 'gale']);
    expect(active({ ...c, level: 5 }, one, 'lamp:one').chosen).toEqual(['dig']);
    // Not one he gave up long ago instead of it.
    const none = visit(c, one, 'lamp:one', () => []);
    expect(none.choices['lamp:one']).toEqual([back('dig'), 'gale']);
    expect(active({ ...none, level: 5 }, one, 'lamp:one').chosen).toEqual([]);
  });

  it('beyond the count, without letting them into the gap he left', () => {
    const l = lib({ features: [{ ...casting, choices: [{ ...spellChoice('prepared', 3), count: { 1: 2, 3: 3, 5: 5 } }] }] });
    const all = ['bolt', 'dig', 'ask', 'ember', 'fog'];
    const at = (c: Character, level: number) => {
      const { chosen, count } = active({ ...c, level }, l, KEY);
      expect(holes({ ...c, level }, l)[KEY] ?? 0).toBe(count - chosen.length);
      return chosen;
    };

    const gap = visit(hero({ [KEY]: all }, { level: 4 }), l, KEY, untick('dig'));
    expect(gap.choices[KEY]).toEqual(['bolt', back('dig'), 'ask', 'ember', 'fog']);
    expect(at(gap, 4)).toEqual(['bolt', 'ask']);
    expect(at(gap, 5)).toEqual(['bolt', 'ask', 'ember', 'fog']);

    // Something new takes the gap, at either level, even one that waited beyond the count.
    for (const level of [4, 5]) {
      expect(visit({ ...gap, level }, l, KEY, tick('gale')).choices[KEY]).toEqual(['bolt', 'gale', 'ask', 'ember', 'fog']);
    }
    const early = visit(gap, l, KEY, tick('fog'));
    expect(early.choices[KEY]).toEqual(['bolt', 'fog', 'ask', 'ember']);
    expect(at(visit(early, l, KEY, untick('fog')), 5)).toEqual(['bolt', 'ask', 'ember']);
    expect(visit({ ...gap, level: 5 }, l, KEY, untick('fog')).choices[KEY]).toEqual(['bolt', 'ask', 'ember']);

    // Further down, where some are above his slots, and with more taken back.
    const two = visit({ ...gap, level: 1 }, l, KEY, untick('bolt'));
    expect(two.choices[KEY]).toEqual([back('bolt'), back('dig'), 'ask', 'ember', 'fog']);
    expect([1, 4, 5].map((level) => at(two, level))).toEqual([[], ['ask'], ['ask', 'ember', 'fog']]);
  });

  it('beyond the count, when what he unticks takes another with it', () => {
    const TRICKS = 'lamp:tricks';
    const l = lib({ features: [feature('tricks', { choices: [choice('tricks', { count: { 1: 2, 5: 4 }, options: [
      option('blade'), option('sharper', { needs: 'blade' }), option('mask'), option('sight'),
    ] })] })] });
    const start = hero({ [TRICKS]: ['blade', 'sharper', 'mask', 'sight'] }, { level: 1 });
    const c = visit(start, l, TRICKS, untick('blade'));
    expect(active(c, l, TRICKS).chosen).toEqual([]);
    expect(active({ ...c, level: 5 }, l, TRICKS).chosen).toEqual(['mask', 'sight']);
    expect(active(visit({ ...c, level: 5 }, l, TRICKS, tick('blade')), l, TRICKS).chosen).toEqual(['blade', 'sharper', 'mask', 'sight']);
  });

  // In several runs, as one long one can pass the time limit on a busy machine.
  it.each([7, 11, 13, 17])('whatever he does at whatever level, run %i', (start) => {
    const l = lib({ features: [
      feature('casting', {
        spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' },
        choices: [
          { ...spellChoice('book', 1, { lists: { 1: ['lamp'], 4: ['lamp', 'toll'] } }, { book: true }), count: { 1: 2, 3: 4, 5: 6 } },
          { ...spellChoice('prepared', 1, { among: 'book' }), count: { 1: 1, 3: 2, 5: 3 } },
        ],
      }),
      feature('mastery', { level: 3, choices: [spellChoice('mastery', 1, { among: 'book' }, { always: true })] }),
      feature('tricks', { choices: [choice('tricks', { count: { 1: 1, 2: 2, 5: 4 }, options: [
        option('blade'), option('sharper', { needs: 'blade' }), option('sharpest', { needs: 'sharper', level: 3 }),
        option('late', { level: 5 }), option('blast', { repeat: 2 }), option('mask'),
      ] })] }),
    ] });
    // The same run each time.
    let seed = start;
    const random = (below: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % below;
    };
    const copies = (ids: string[], id: string) => ids.filter((p) => p === id).length;
    let c = hero({}, { level: 5 });
    let kept = 0;
    let unfinished = 0;
    for (let i = 0; i < 750; i++) {
      c = { ...c, level: 1 + random(6) };
      const keys = derive(c, l).choices.map((a) => a.key);
      const key = keys[random(keys.length)]!;
      const before = active(c, l, key);
      const stored = c.choices[key] ?? [];
      const beyond = before.chosen.length === before.count && stored.length > before.count;
      const gone = before.chosen.length > 0 && random(3) > 0 ? before.chosen[random(before.chosen.length)]! : undefined;
      if (gone !== undefined) c = visit(c, l, key, untick(gone));
      const now = active(c, l, key);
      if (gone !== undefined) {
        // At any level, what he unticked goes with what needs it, and from this one up nothing steps in.
        for (let level = 1; level <= 6; level++) {
          const at = (picks: string[]) => {
            const known = { ...c, level, choices: { ...c.choices, [key]: picks } };
            return derive(known, l).choices.find((a) => a.key === key);
          };
          const was = at(stored);
          if (!was) continue;
          let left = was.chosen;
          if (left.includes(gone)) left = left.toSpliced(left.indexOf(gone), 1);
          const hasNeed = (id: string) => {
            const needs = was.choice.options.find((o) => o.id === id)?.needs;
            return needs === undefined || left.includes(needs);
          };
          while (!left.every(hasNeed)) left = left.filter(hasNeed);
          const is = at(c.choices[key]!)!.chosen;
          const step = `step ${i}: ${key} at ${level}, ${stored} to ${c.choices[key]}`;
          // Nothing is held back below this level if every pick counts here.
          if (level < c.level) expect(is, step).toEqual(expect.arrayContaining(left));
          else expect(is.toSorted(), step).toEqual(left.toSorted());
        }
        if (beyond) unfinished++;
      }
      const between = c.choices[key];
      const free = now.choice.options.filter((o) => !now.unavailable.includes(o.id) && !now.chosen.includes(o.id));
      const added = now.chosen.length < now.count && free.length > 0 && random(4) > 0 ? free[random(free.length)]!.id : undefined;
      if (added !== undefined) c = visit(c, l, key, tick(added));

      const after = c.choices[key] ?? [];
      for (const id of new Set(stored)) {
        if (id === gone || id.startsWith(back(''))) continue;
        expect(copies(after, id), `step ${i}: ${id} in ${key}, ${stored} to ${after}`).toBeGreaterThanOrEqual(copies(stored, id));
        if (!before.chosen.includes(id)) kept++;
      }
      if (gone !== undefined && gone !== added) expect(copies(after, gone)).toBe(copies(stored, gone) - 1);
      if (added !== undefined) {
        // It brings back only what was waiting for it.
        const extra = active(c, l, key).chosen.filter((id) => !now.chosen.includes(id));
        if (!now.chosen.includes(added)) expect(extra).toContain(added);
        expect(extra.filter((id) => id !== added && !id.startsWith('sharp')), `step ${i}: ${added} in ${between} to ${after} at ${c.level}`).toEqual([]);
      }
    }
    expect(kept).toBeGreaterThan(125);
    expect(unfinished).toBeGreaterThan(50);
  });
});

describe('options with conditions', () => {
  const KEY = 'lamp:tricks';
  const l = (count: number) => lib({ features: [
    casting,
    feature('tricks', { choices: [choice('tricks', { count: { 1: count }, options: [
      option('blade'),
      option('late', { level: 7 }),
      option('sharper', { needs: 'blade' }),
      option('sharpest', { needs: 'sharper' }),
      option('blast', { repeat: 2, choices: [spellChoice('which', 1, { min: 0, max: 0, among: 'known' })] }),
    ] })] }),
    feature('gift', { effects: [{ kind: 'spells', spells: { 1: ['glow', 'hum'] } }] }),
  ] });

  it('are offered from their level only', () => {
    const c = hero({ [KEY]: ['late', 'blade'] });
    expect(active(c, l(2), KEY)).toMatchObject({ chosen: ['blade'], unavailable: ['late', 'sharpest'] });
    expect(holes(c, l(2))[KEY]).toBe(1);
    expect(active({ ...c, level: 7 }, l(2), KEY).chosen).toEqual(['late', 'blade']);
  });

  it('need the other option, whichever was picked first', () => {
    expect(active(hero({ [KEY]: ['sharpest', 'sharper', 'blade'] }), l(3), KEY)).toMatchObject({
      chosen: ['sharpest', 'sharper', 'blade'], unavailable: ['late'],
    });
    expect(active(hero({ [KEY]: ['sharper', 'sharpest'] }), l(3), KEY)).toMatchObject({
      chosen: [], unavailable: ['late', 'sharper', 'sharpest'],
    });
  });

  it('leave their place to a pick that counts', () => {
    // At a lower level the option they need no longer fits.
    expect(active(hero({ [KEY]: ['sharper', 'blade'] }), l(1), KEY).chosen).toEqual(['blade']);
  });

  it('leave no gap that an earlier pick could fill', () => {
    // Two don't fit at first, for want of the last.
    expect(active(hero({ [KEY]: ['sharpest', 'sharper', 'blast', 'blade'] }), l(3), KEY).chosen).toEqual(['blast', 'blade', 'sharper']);
    // One he can't have yet takes no place from the others.
    expect(active(hero({ [KEY]: ['sharper', 'late', 'blade'] }), l(2), KEY).chosen).toEqual(['sharper', 'blade']);
  });

  it('can be picked more than once, with as many picks of their own', () => {
    const c = hero({ [KEY]: ['blast', 'blast', 'blast'], [`${KEY}/blast/which`]: ['glow', 'hum'] });
    expect(active(c, l(3), KEY)).toMatchObject({ chosen: ['blast', 'blast'], unavailable: ['late', 'sharper', 'sharpest'] });
    expect(active(c, l(3), `${KEY}/blast/which`)).toMatchObject({ count: 2, chosen: ['glow', 'hum'] });
    expect(active(c, l(1), `${KEY}/blast/which`)).toMatchObject({ count: 1, chosen: ['glow'] });
  });

  it('keep the picks beyond the count, repeats included', () => {
    const stored = ['blast', 'blast', 'blade'];
    const one = active(hero({ [KEY]: stored }), l(1), KEY);
    expect(one.chosen).toEqual(['blast']);
    expect(editPicks(hero({ [KEY]: stored }), one, [])).toEqual([back('blast'), 'blast', 'blade']);
    const c = visit(hero({ [KEY]: stored }), l(1), KEY, untick('blast'), tick('blast'));
    expect(c.choices[KEY]).toEqual(stored);
  });
});

describe('other effects', () => {
  const withEffects = (...effects: Effect[]) =>
    lib({ features: [feature('gift', { effects })], choices: [choice('skills', { kind: 'skill', options: [option('arcana')] })] });
  const skill = (c: Character, l: Library, id: string) => derive(c, l).skills.find((s) => s.id === id)!.bonus;

  it('give half the Proficiency Bonus, rounded down, to other skills', () => {
    const l = withEffects({ kind: 'halfProficiency' });
    const c = hero({ 'lamp:skills': ['arcana'] });
    // +3 at level 5, so 1 for the others.
    expect(skill(c, l, 'arcana')).toBe(7);
    expect(skill(c, l, 'history')).toBe(5);
    expect(skill({ ...c, level: 9 }, l, 'history')).toBe(6);
    expect(derive(c, l).skills.find((s) => s.id === 'history')).toMatchObject({ proficient: false, expert: false });
    expect(derive(c, l).initiative).toBe(0);
  });

  it('add to named skills', () => {
    const l = withEffects({ kind: 'skillBonus', skills: ['arcana', 'juggling'], value: { ability: 'wis', min: 1 } });
    const wis = (n: number) => hero({}, { baseScores: { ...hero().baseScores, wis: n } });
    expect(skill(wis(16), l, 'arcana')).toBe(7);
    expect(skill(wis(6), l, 'arcana')).toBe(5);
    expect(skill(wis(16), l, 'history')).toBe(4);
  });

  it('add to every saving throw', () => {
    const l = withEffects({ kind: 'bonus', target: 'saves', value: { ability: 'cha', min: 1 } });
    const { abilities } = derive(hero({}, { baseScores: { ...hero().baseScores, str: null } }), l);
    expect(Object.values(abilities).map((a) => a.save)).toEqual([null, 3, 3, 10, 4, 6]);
  });

  it('change the size, which may be blank until then', () => {
    const l = lib({}, { features: [feature('size', { choices: [choice('size', {
      options: [option('small', { effects: [{ kind: 'size', size: 'Small' }] })],
    })] })] });
    expect(derive(hero(), l).size).toBe('Medium');
    expect(derive(hero({ 'turnip:size': ['small'] }), l).size).toBe('Small');
    l.species[0]!.size = '';
    expect(derive(hero(), l).size).toBeNull();
  });

  it('let a tracker come back differently by level', () => {
    const l = lib({ features: [feature('muse', { tracker: {
      id: 'muse', name: 'Muse', max: 3, shortRest: { byLevel: { 5: 'all' } }, longRest: { byLevel: { 1: 1, 5: 'all' } },
    } })] });
    const after = (level: number, kind: 'short' | 'long') =>
      rest(hero({}, { level, trackersUsed: { 'lamp:muse': 3 } }), kind, l).trackersUsed['lamp:muse'];
    expect([after(4, 'short'), after(5, 'short'), after(4, 'long'), after(5, 'long')]).toEqual([3, 0, 2, 0]);
    // The sheet says what it does now.
    expect(derive(hero({}, { level: 4 }), l).features[0]!.feature.tracker).toMatchObject({ shortRest: 0, longRest: 1 });
  });
});
