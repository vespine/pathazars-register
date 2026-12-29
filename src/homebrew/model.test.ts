import { describe, expect, test } from 'vitest';
import { builtIn } from '../content';
import { byId } from '../content/testHelpers';
import { FULL_SLOTS } from '../content/srd52/shared/slots';
import type { Choice, ClassDef, ContentItem, Effect, Feature, Option, SpellFilter, Tracker } from '../rules/types';
import { copyOf, newHomebrew, parseHomebrew, versionFor, withItem, type Homebrew, type HomebrewKind } from './model';
import { forSheet } from './onSheet';
import { subclassFeature } from './usualParts';

const KINDS: HomebrewKind[] = ['species', 'background', 'class', 'subclass'];
const barbarian = byId(builtIn.classes, 'barbarian');
const dwarf = byId(builtIn.species, 'dwarf');

const reasonFor = (raw: unknown) => {
  const result = parseHomebrew(raw);
  return result.ok ? 'ok' : result.reason;
};

const FEATURE: Feature = { id: 'roots', name: 'Roots', level: 1, text: '' };
const TRACKER: Tracker = { id: 'water', name: 'Water', max: 2, shortRest: 0, longRest: 'all' };
const CHOICE: Choice = { id: 'soil', label: 'Soil', count: { 1: 1 }, kind: 'plain', options: [{ id: 'clay', name: 'Clay' }] };
const BONUS = { kind: 'bonus', target: 'ac', value: 1 };

const item = (change: object, kind: HomebrewKind = 'species') => {
  const h = newHomebrew(kind);
  return { ...h, item: { ...h.item, ...change } };
};
const feature = (change: object) => item({ features: [{ ...FEATURE, ...change }] });
const effect = (e: object) => feature({ effects: [e] });
const value = (v: unknown) => effect({ ...BONUS, value: v });
const tracker = (change: object) => feature({ tracker: { ...TRACKER, ...change } });
const choice = (change: object) => item({ choices: [{ ...CHOICE, ...change }] });
const option = (change: object) => choice({ options: [{ ...CHOICE.options[0], ...change }] });
const nested = (change: object) => option({ choices: [{ ...CHOICE, ...change }] });
const many = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));

describe('newHomebrew', () => {
  test.each(KINDS)('a blank %s can be saved as it is', (kind) => {
    const h = newHomebrew(kind);
    expect(h).toMatchObject({ schemaVersion: 1, kind, item: { id: h.id, name: '', source: 'homebrew', features: [], choices: [] } });
    expect(h.id).toMatch(/^hb-[0-9a-f-]{36}$/);
    expect(parseHomebrew(h)).toEqual({ ok: true, value: h });
  });

  test('a blank class has a d8', () => {
    expect(newHomebrew('class').item).toMatchObject({ hitDie: 8, fixedHp: 5 });
  });
});

describe('copyOf', () => {
  test('a copied class keeps its inner ids and goes on offering the original’s subclasses', () => {
    const copy = copyOf('class', barbarian);
    expect(copy.item.id).toBe(copy.id);
    expect(copy.id).toMatch(/^hb-/);
    expect(copy.item).toMatchObject({ name: 'Barbarian (copy)', source: 'homebrew', subclassesFrom: 'barbarian' });
    expect(copy.item.features[0]!.tracker!.id).toBe('rage');
    const again = copyOf('class', copy.item);
    expect(again.item).toMatchObject({ name: 'Barbarian (copy) (copy)', subclassesFrom: 'barbarian' });
    expect(again.id).not.toBe(copy.id);
  });

  test('only a class has subclassesFrom', () => {
    expect(copyOf('species', dwarf).item).not.toHaveProperty('subclassesFrom');
  });

  test('shares nothing with the original', () => {
    const copy = copyOf('species', dwarf);
    copy.item.features[0]!.name = 'changed';
    expect(dwarf.features[0]!.name).toBe('Darkvision');
  });

  test('gives a blank name no "(copy)", and a very long one still fits', () => {
    expect(copyOf('species', { ...dwarf, name: ' ' }).item.name).toBe(' ');
    const long = copyOf('species', { ...dwarf, name: 'x'.repeat(200) });
    expect(long.item.name).toMatch(/x \(copy\)$/);
    expect(reasonFor(long)).toBe('ok');
  });
});

const FILTER: SpellFilter = { lists: { 1: ['wizard'], 10: ['wizard', 'hb-toll'] }, min: 0, max: 'slots' };
const SPELL_CHOICE: Choice = { id: 'lamp-spells', label: 'Glows', count: { 1: 4, 20: 25 }, kind: 'spell', options: [], spells: FILTER };
/** Has every field that came with spells. */
const lamplighter: ClassDef = {
  ...barbarian, id: 'lamplighter', name: 'Lamplighter', choices: [],
  features: [
    {
      ...FEATURE, id: 'casting', name: 'Lamplight',
      spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' },
      spellsToRead: ['wish'],
      tracker: { ...TRACKER, shortRest: { byLevel: { 1: 0, 5: 'all' } }, longRest: { byLevel: { 1: 1 } }, note: 'Mind the wick.' },
      effects: [
        { kind: 'bonus', target: 'saves', value: { ability: 'cha', min: 1 } },
        { kind: 'spells', spells: { 1: ['light'], 5: ['fireball', 'sleep'] }, free: 'atWill' },
        { kind: 'spellAbility', ability: 'cha' },
        { kind: 'halfProficiency' },
        { kind: 'ritualsFromBook' },
        { kind: 'skillBonus', skills: ['arcana'], value: { ability: 'wis', min: 1 } },
        { kind: 'size', size: 'Small' },
      ],
      choices: [
        SPELL_CHOICE,
        { ...SPELL_CHOICE, id: 'book', label: 'Lamplighter book', book: true, optional: true },
        {
          ...SPELL_CHOICE, id: 'signature', label: 'Signature', always: true,
          free: { uses: 1, shortRest: 'all', longRest: 'all' },
          spells: { lists: {}, also: ['light'], min: 1, max: 9, schools: ['evocation'], ritual: true, time: 'Action', among: 'book' },
        },
      ],
    },
    {
      ...FEATURE, id: 'tricks', name: 'Tricks',
      choices: [{
        ...CHOICE, id: 'tricks', count: { 1: 3 }, note: 'A wick is a string.',
        options: [
          { id: 'wick', name: 'Wick' },
          { id: 'blast', name: 'Blast', level: 5, needs: 'wick', repeat: 3, choices: [{ ...SPELL_CHOICE, spells: { ...FILTER, among: 'known' } }] },
        ],
      }],
    },
  ],
};

describe('a copied spellcaster', () => {
  const copy = copyOf('class', lamplighter);

  test('keeps every part of its spellcasting, through a backup', () => {
    expect(parseHomebrew(JSON.parse(JSON.stringify(copy)))).toEqual({ ok: true, value: copy });
    const [casting, tricks] = copy.item.features;
    const [was, wasTricks] = lamplighter.features;
    expect({ ...casting, choices: [] }).toEqual({ ...was, choices: [] });
    expect(tricks).toEqual(wasTricks);
    expect(casting!.choices!.map(({ label: _, ...c }) => c)).toEqual(was!.choices!.map(({ label: _, ...c }) => c));
  });

  test('goes on using the original’s spell list', () => {
    expect(copy.item.features[0]!.choices![0]!.spells!.lists).toEqual({ 1: ['wizard'], 10: ['wizard', 'hb-toll'] });
  });
});

describe('the labels of a copy', () => {
  /** As the sheet shows them. */
  const labels = (h: Homebrew) => forSheet(h).features.flatMap((f) => (f.choices ?? []).map((c) => c.label));
  const rogue = byId(builtIn.classes, 'rogue');
  /** Every name on the way to this one, a key at a time: back to nothing, then letter by letter. */
  const typed = (h: Homebrew, name: string): Homebrew => {
    const back = [...h.item.name].map((_, i) => h.item.name.slice(0, -i - 1));
    const on = [...name].map((_, i) => name.slice(0, i + 1));
    return [...back, ...on].reduce((now, next) => withItem(now, { ...now.item, name: next }), h);
  };
  const withLabel = (h: Homebrew, label: string): Homebrew => {
    const features = h.item.features.map((f) => ({ ...f, ...(f.choices && { choices: f.choices.map((c) => (c.kind === 'subclass' ? { ...c, label } : c)) }) }));
    return withItem(h, { ...h.item, features });
  };

  test('follow its own name, with nothing stored', () => {
    const copy = copyOf('class', rogue);
    expect(copy.item.features.flatMap((f) => f.choices ?? []).find((c) => c.kind === 'subclass')!.label).toBe('');
    expect(labels(copy)).toContain('Rogue (copy) subclass');
    const renamed = typed(copy, 'Toll Keeper');
    expect(labels(renamed)).toEqual(expect.arrayContaining(['Toll Keeper subclass', 'Epic Boon']));
    expect(labels(renamed).join()).not.toMatch(/Rogue/);
    expect(renamed.item).toEqual({ ...copy.item, name: 'Toll Keeper' });
    expect(labels(copyOf('class', renamed.item))).toContain('Toll Keeper (copy) subclass');
  });

  test('never have the original’s, whatever is copied', () => {
    const kinds = { species: builtIn.species, background: builtIn.backgrounds, class: [...builtIn.classes, lamplighter], subclass: builtIn.subclasses };
    for (const [kind, items] of Object.entries(kinds)) {
      for (const original of items) {
        const { choices, features } = forSheet(typed(copyOf(kind as HomebrewKind, original), 'Turnip'));
        const own = [...choices, ...features.flatMap((f) => f.choices ?? [])];
        const all = [...own, ...own.flatMap((c) => c.options.flatMap((o) => o.choices ?? []))].map((c) => c.label);
        // The copy keeps the names of features, and the Hunter has one called Hunter’s Prey.
        const left = all.filter((l) => l.includes(original.name) && !original.features.some((f) => f.name === l));
        expect(left, original.name).toEqual([]);
        // What had a label of its own still has one, or he couldn't tell two choices apart.
        const had = [...original.choices, ...original.features.flatMap((f) => f.choices ?? [])].map((c) => c.label);
        expect(new Set(own.map((c) => c.label)).size, original.name).toBe(new Set(had).size);
      }
    }
    expect(labels(copyOf('class', lamplighter))).toContain('Book');
  });

  test('read well in a copied Bard, before and after a new name, and tell its choices apart', () => {
    const copy = copyOf('class', byId(builtIn.classes, 'bard'));
    for (const [h, name] of [[copy, 'Bard (copy)'], [typed(copy, 'Toll Keeper'), 'Toll Keeper']] as const) {
      expect(labels(h)).toEqual(expect.arrayContaining(['Cantrips', 'Prepared spells', `${name} subclass`]));
      expect(new Set(labels(h)).size).toBe(labels(h).length);
      expect(forSheet(h).choices.map((c) => c.label)).toEqual([`${name} skills`, 'Musical Instruments', `${name} starting equipment`]);
      expect(labels(h).filter((l) => l.includes('Bard') && !l.startsWith(name))).toEqual([]);
    }
  });

  test('stay as they are when he typed them, though the name passes through them', () => {
    for (const label of ['Toll Keeper subclass', 'T subclass', 'Rogue (copy) subclass', 'Rogue subclass', ' subclass']) {
      const h = typed(withLabel(copyOf('class', rogue), label), 'Toll Keeper');
      const stored = h.item.features.flatMap((f) => f.choices ?? []).find((c) => c.kind === 'subclass')!;
      expect(stored.label).toBe(label);
      expect(typed(h, 'Lamplighter').item.features).toEqual(h.item.features);
    }
  });

  test('stay as they are in a copy made before', () => {
    const old = { ...copyOf('class', rogue), item: { ...copyOf('class', rogue).item, features: rogue.features } } as Homebrew;
    expect(labels(old)).toEqual(expect.arrayContaining(['Rogue subclass', 'Rogue Epic Boon']));
    expect(labels(typed(old, 'Toll Keeper'))).toEqual(labels(old));
    expect(labels({ ...copyOf('class', old.item) })).toEqual(labels(old));
  });

  test('go on showing the feature’s name where they were blank before', () => {
    const blank = subclassFeature([], []);
    const own = { ...newHomebrew('class').item, name: 'Toll Keeper', features: [blank, { ...blank, id: 'path', name: 'Path' }] };
    const h = withItem(newHomebrew('class'), own);
    expect(labels(h)).toEqual(['Subclass', 'Path']);
    expect(labels(copyOf('class', h.item))).toEqual(['Subclass', 'Path']);
  });

  test('are never too long to save', () => {
    const copy = withItem(copyOf('class', rogue), { ...rogue, name: 'x'.repeat(200) });
    expect(Math.max(...labels(copy).map((l) => l.length))).toBeLessThanOrEqual(200);
  });
});

describe('what would be too much for the sheet is refused', () => {
  const grants = (n: number, levels: number) => ({
    kind: 'spells', spells: Object.fromEntries(many(levels, (i) => [i + 1, many(n / levels, (j) => `s${i}-${j}`)])),
  });
  const features = (n: number, make: (i: number) => object) => item({ features: many(n, (i) => ({ ...FEATURE, id: `f${i}`, ...make(i) })) });
  const casts = { spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' } };
  const spellChoices = (n: number, f: number) => many(n, (i) => ({ ...CHOICE, id: `c${f}-${i}`, kind: 'spell', options: [], spells: FILTER }));

  test('spells given, counted over levels, features and options', () => {
    expect(reasonFor(features(5, () => ({ effects: [grants(100, 20)] })))).toBe('ok');
    expect(reasonFor(features(6, () => ({ effects: [grants(100, 20)] })))).toBe('invalid');
    const inOptions = (n: number) =>
      features(1, () => ({ choices: [{ ...CHOICE, options: many(n, (i) => ({ id: `o${i}`, name: '', effects: [grants(100, 1)] })) }] }));
    expect([inOptions(5), inOptions(6)].map(reasonFor)).toEqual(['ok', 'invalid']);
  });

  test('features with spellcasting', () => {
    expect([10, 11].map((n) => reasonFor(features(n, () => casts)))).toEqual(['ok', 'invalid']);
  });

  test('choices of spells', () => {
    expect([1, 2, 3].map((n) => reasonFor(features(n, (i) => ({ choices: spellChoices(100, i) }))))).toEqual(['ok', 'ok', 'invalid']);
  });
});

describe('versionFor', () => {
  const of = (h: Pick<Homebrew, 'kind' | 'item'>) => versionFor(h.kind, h.item);
  const casting = lamplighter.features[0]!;

  test('is 1 for whatever the version before this one could make', () => {
    for (const kind of KINDS) expect(of(newHomebrew(kind)), kind).toBe(1);
    for (const id of ['barbarian', 'fighter', 'monk', 'rogue']) expect(of(copyOf('class', byId(builtIn.classes, id))), id).toBe(1);
    expect(of(copyOf('species', dwarf))).toBe(1);
    expect(of(feature({ effects: [BONUS], tracker: TRACKER, choices: [CHOICE] }) as Homebrew)).toBe(1);
  });

  test('is 1 with expertise in any skill, as a Rogue has it', () => {
    expect(of(choice({ kind: 'expertise', options: [] }) as Homebrew)).toBe(1);
  });

  test('is 2 for a copied class with spellcasting', () => {
    expect(of(copyOf('class', byId(builtIn.classes, 'bard')))).toBe(2);
  });

  const only = (change: object) => feature(change) as Homebrew;
  test.each<[string, Homebrew]>([
    ['spellcasting', only({ spellcasting: casting.spellcasting })],
    ['spells to read', only({ spellsToRead: ['wish'] })],
    ['a note on a tracker', only({ tracker: { ...TRACKER, note: 'Mind the wick.' } })],
    ['a rest that gives more by level', only({ tracker: { ...TRACKER, shortRest: { byLevel: { 1: 1 } } } })],
    ['a long rest that gives more by level', only({ tracker: { ...TRACKER, longRest: { byLevel: { 1: 1 } } } })],
    ...casting.effects!.flatMap((e): [string, Homebrew][] => {
      const what = `the effect ${e.kind}`;
      return [[what, only({ effects: [e] })], [`${what} on an option`, option({ effects: [e] }) as Homebrew]];
    }),
    ...[{ level: 2 }, { needs: 'clay' }, { repeat: 2 }].map((o: Partial<Option>): [string, Homebrew] => [`an option’s ${Object.keys(o)}`, option(o) as Homebrew]),
    ...[{ kind: 'spell' }, { spells: FILTER }, { book: true }, { always: true }, { free: 'atWill' }, { optional: true }, { note: 'Soil is earth.' }].map(
      (c): [string, Homebrew] => [`a choice’s ${Object.keys(c)}`, choice(c) as Homebrew],
    ),
    ['a choice of spells in an option', nested({ kind: 'spell' }) as Homebrew],
    ['expertise in only some skills', choice({ kind: 'expertise', options: [{ id: 'arcana', name: 'Arcana' }] }) as Homebrew],
  ])('is 2 with %s', (_, h) => {
    expect(of(h)).toBe(2);
    const read = parseHomebrew(h);
    expect(read).toMatchObject({ ok: true, value: { schemaVersion: 2, item: h.item } });
  });

  test.each<[string, Effect]>([
    ['spells he can only cast without a slot', { kind: 'spells', spells: { 1: ['glow'] }, free: 'atWill', onlyFree: true }],
    ['a note on casting them', { kind: 'spells', spells: { 1: ['glow'] }, free: 'atWill', note: 'Only on yourself.' }],
  ])('is 3 with %s, wherever that is', (_, effect) => {
    for (const h of [only({ effects: [effect] }), only({ effects: [effect], spellsToRead: ['wish'] }), option({ effects: [effect] }) as Homebrew]) {
      expect(of(h)).toBe(3);
      expect(parseHomebrew(h)).toMatchObject({ ok: true, value: { schemaVersion: 3, item: h.item } });
    }
  });

  test('is 3 for no included class but the Warlock', () => {
    expect(builtIn.classes.filter((i) => of(copyOf('class', i)) === 3).map((i) => i.id)).toEqual(['warlock']);
    for (const i of builtIn.species) expect(of(copyOf('species', i)), i.id).toBeLessThan(3);
    for (const i of builtIn.subclasses) expect(of(copyOf('subclass', i)), i.id).toBeLessThan(3);
    for (const i of builtIn.backgrounds) expect(of(copyOf('background', i)), i.id).toBeLessThan(3);
  });

  test('every way to make or change a record stamps it', () => {
    expect(copyOf('class', lamplighter).schemaVersion).toBe(2);
    expect(copyOf('species', byId(builtIn.species, 'elf')).schemaVersion).toBe(2);
    expect(copyOf('species', dwarf).schemaVersion).toBe(1);
    const h = newHomebrew('class');
    const casts = withItem(h, { ...h.item, features: lamplighter.features });
    expect(casts.schemaVersion).toBe(2);
    expect(withItem(casts, { ...casts.item, features: [] }).schemaVersion).toBe(1);
  });

  test('a stored version 1 record is read as it was', () => {
    const old = JSON.parse(JSON.stringify(copyOf('class', barbarian)));
    expect(old.schemaVersion).toBe(1);
    const read = parseHomebrew(old);
    expect(read.ok && JSON.parse(JSON.stringify(read.value))).toEqual(old);
  });
});

describe('parseHomebrew accepts', () => {
  test.each<[string, Homebrew]>([
    ...builtIn.species.map((i): [string, Homebrew] => [i.name, copyOf('species', i)]),
    ...builtIn.backgrounds.map((i): [string, Homebrew] => [i.name, copyOf('background', i)]),
    ...builtIn.classes.map((i): [string, Homebrew] => [i.name, copyOf('class', i)]),
    ...builtIn.subclasses.map((i): [string, Homebrew] => [i.name, copyOf('subclass', i)]),
  ])('built-in content: %s', (_, h) => {
    const result = parseHomebrew(JSON.parse(JSON.stringify(h)));
    expect(result).toEqual({ ok: true, value: h });
  });

  const effects: Effect[] = [
    { kind: 'bonus', target: 'ac', value: -1 },
    { kind: 'bonus', target: 'speed', value: { byLevel: { 1: 5, 20: 10 } }, when: 'always' },
    { kind: 'bonus', target: 'initiative', value: { proficiencyBonus: true }, when: 'armored' },
    { kind: 'bonus', target: 'hpMax', value: { ability: 'con', min: -5 }, when: 'unarmored' },
    { kind: 'bonus', target: 'hpPerLevel', value: { perLevel: 2 }, when: 'notHeavy' },
    { kind: 'bonus', target: 'speed', value: 5, when: 'unarmoredNoShield' },
    { kind: 'unarmoredAc', abilities: ['dex'] },
    { kind: 'unarmoredAc', abilities: ['dex', 'wis'], base: 13, shield: false },
    { kind: 'spells', spells: { 1: ['glow'], 5: [] } },
    { kind: 'spells', spells: { 3: ['glow'] }, free: 'atWill' },
    { kind: 'spells', spells: { 3: ['glow'] }, free: { uses: { proficiencyBonus: true }, shortRest: 1, longRest: 'all' } },
    { kind: 'spellAbility', ability: 'cha' },
    { kind: 'training', training: {} },
    {
      kind: 'training',
      training: {
        skills: ['nature'], saves: ['str'], weapons: ['Trowel'], armor: ['light', 'medium', 'heavy'],
        shields: true, tools: ['Lamp Oil'], languages: ['Turnip'],
      },
    },
    { kind: 'ability', ability: 'str', value: 4, max: 25 },
  ];
  const trackers: Tracker['max'][] = [
    0, null, 'proficiencyBonus', { 1: 2, 3: 3 }, {}, { byLevel: { 1: 2 } }, { proficiencyBonus: true },
    { ability: 'cha', min: 1 }, { perLevel: 5 },
  ];
  test('every building block, unchanged', () => {
    const full = item({
      description: 'Lives in a field.\n<b>Not HTML</b>',
      features: [
        { ...FEATURE, effects, column: { name: 'Leaves', values: { 1: '+1', 20: '+9' } } },
        ...trackers.map((max, i) => ({
          ...FEATURE, id: `t${i}`, tracker: { ...TRACKER, id: `t${i}`, mode: i % 2 ? 'counter' : 'uses', max, shortRest: 1 },
        })),
        {
          ...FEATURE, id: 'picks',
          choices: (['skill', 'expertise', 'abilityBoost', 'subclass', 'equipment', 'language', 'tool', 'plain'] as const).map((kind) => ({
            ...CHOICE, id: kind, kind, maxEach: 2, max: 24, distinct: 'soils',
            options: [{ id: 'clay', name: 'Clay', text: 'Sticky.', effects, choices: [CHOICE] }],
          })),
        },
      ],
    });
    expect(parseHomebrew(JSON.parse(JSON.stringify(full)))).toEqual({ ok: true, value: { ...full, schemaVersion: 2 } });
  });

  test('the largest values allowed', () => {
    expect(reasonFor(item({
      name: 'x'.repeat(200), description: 'x'.repeat(20_000), speed: 999,
      features: many(200, (i) => ({ ...FEATURE, id: `f${i}`, level: 20 })),
      choices: [{ ...CHOICE, count: { 20: 999 }, options: many(200, (i) => ({ id: `o${i}`, name: '' })) }],
    }))).toBe('ok');
  });

  test('a subclass whose class is not chosen yet', () => {
    expect(reasonFor(item({ classId: '' }, 'subclass'))).toBe('ok');
  });
});

describe('parseHomebrew builds afresh', () => {
  test('unknown fields are dropped, and the source is always homebrew', () => {
    const raw = {
      ...item({ source: 'srd', extra: 1, features: [{ ...FEATURE, html: '<b>', tracker: { ...TRACKER, x: 1 }, effects: [{ ...BONUS, x: 1 }] }] }),
      extra: 1,
    };
    const result = parseHomebrew(raw);
    if (!result.ok) throw new Error('refused');
    expect(result.value.item.source).toBe('homebrew');
    expect(JSON.stringify(result.value)).not.toMatch(/extra|html|"x"/);
    expect(result.value.item).not.toBe(raw.item);
    expect(result.value.item.features[0]).not.toBe(raw.item.features[0]);
  });

  test('missing optional fields stay missing', () => {
    const result = parseHomebrew(feature({ tracker: undefined, column: undefined }));
    if (!result.ok) throw new Error('refused');
    expect(Object.keys(result.value.item.features[0]!)).toEqual(['id', 'name', 'level', 'text']);
    expect(result.value.item).not.toHaveProperty('description');
  });
});

describe('parseHomebrew refuses', () => {
  const base = newHomebrew('species');
  const withId = (id: unknown) => ({ ...base, id, item: { ...base.item, id } });
  const casts = (change: object) => feature({ spellcasting: { ability: 'int', slots: {}, restore: 'long', ...change } });
  const filter = (change: object) => choice({ kind: 'spell', spells: { ...FILTER, ...change } });
  /** As a file would hold it: an own key, not the prototype. */
  const proto = (json: string) => JSON.parse(`{"__proto__": ${json}}`) as object;

  test.each<[string, unknown]>([
    ['nothing', null], ['a list', []], ['text', 'x'],
    ['no version', { ...base, schemaVersion: undefined }],
    ['version 0', { ...base, schemaVersion: 0 }],
    ['no kind', { ...base, kind: undefined }],
    ['a kind that is not text', { ...base, kind: 3 }],
    ['no item', { ...base, item: undefined }],
    ['an id of built-in content', withId('dwarf')],
    ['an id with a colon', withId('hb-a:b')],
    ['an id with a line after it', withId('hb-a\n')],
    ['an id that is only the prefix', withId('hb-')],
    ['an item with another id', { ...base, item: { ...base.item, id: 'hb-other' } }],
    ['a date that is not one', { ...base, updatedAt: 'yesterday' }],
    ['the wrong kind for its item', { ...base, kind: 'class' }],
    ['an unknown edition', item({ edition: '3.5e' })],
    ['a name that is not text', item({ name: 5 })],
    ['a 201-character name', item({ name: 'x'.repeat(201) })],
    ['a 20,001-character description', item({ description: 'x'.repeat(20_001) })],
    ['a 20,001-character text', feature({ text: 'x'.repeat(20_001) })],
    ['a null description', item({ description: null })],
    ['a creature type that is not text', item({ creatureType: null })],
    ['a size that is not text', item({ size: 1 })],
    ['a speed of 1000', item({ speed: 1000 })],
    ['a fractional speed', item({ speed: 2.5 })],
    ['features that are not a list', item({ features: {} })],
    ['201 features', item({ features: many(201, (i) => ({ ...FEATURE, id: `f${i}` })) })],
    ['two features with one id', item({ features: [FEATURE, FEATURE] })],
    ['an empty feature id', feature({ id: '' })],
    ['a feature id with a slash', feature({ id: 'a/b' })],
    ['__proto__ as a feature id', feature({ id: '__proto__' })],
    ['level 0', feature({ level: 0 })],
    ['level 21', feature({ level: 21 })],
    ['level 1.5', feature({ level: 1.5 })],
    ['level as text', feature({ level: '1' })],
    ['a column with a value for level 21', feature({ column: { name: 'x', values: { 21: 'a' } } })],
    ['a column with a number', feature({ column: { name: 'x', values: { 1: 1 } } })],
    ['a column with __proto__', feature({ column: { name: 'x', values: proto('"a"') } })],
    ['a column with no name', feature({ column: { values: {} } })],
    ['effects that are not a list', feature({ effects: BONUS })],
    ['an effect with no kind', effect({ target: 'ac', value: 1 })],
    ['a bonus with no target', effect({ kind: 'bonus', value: 1 })],
    ['a bonus with no value', value(undefined)],
    ['a bonus of 1000', value(1000)], ['a bonus of -1000', value(-1000)],
    ['a bonus of 0.5', value(0.5)], ['a bonus of NaN', value(NaN)], ['a bonus of Infinity', value(Infinity)],
    ['a bonus as text', value('1')], ['a null bonus', value(null)],
    ['an empty amount', value({})], ['an unknown amount', value({ dice: 6 })],
    ['two amounts in one', value({ perLevel: 1, byLevel: { 1: 1 } })],
    ['perLevel 0.5', value({ perLevel: 0.5 })],
    ['bare steps as a bonus', value({ 1: 2 })],
    ['steps for level 0', value({ byLevel: { 0: 1 } })],
    ['steps for level 21', value({ byLevel: { 21: 1 } })],
    ['steps for level 01', value({ byLevel: { '01': 1 } })],
    ['a fractional step', value({ byLevel: { 1: 1.5 } })],
    ['steps for __proto__', value({ byLevel: proto('1') })],
    ['proficiencyBonus false', value({ proficiencyBonus: false })],
    ['an unknown ability', value({ ability: 'luck', min: 1 })],
    ['an ability with no least', value({ ability: 'str' })],
    ['a fractional least', value({ ability: 'str', min: 0.5 })],
    ['unarmoured AC from an unknown ability', effect({ kind: 'unarmoredAc', abilities: ['luck'] })],
    ['a fractional AC base', effect({ kind: 'unarmoredAc', abilities: [], base: 10.5 })],
    ['a shield that is not yes or no', effect({ kind: 'unarmoredAc', abilities: [], shield: 1 })],
    ['no training', effect({ kind: 'training' })],
    ['training in an unknown save', effect({ kind: 'training', training: { saves: ['luck'] } })],
    ['training in unknown armour', effect({ kind: 'training', training: { armor: ['paper'] } })],
    ['training in a skill that is not an id', effect({ kind: 'training', training: { skills: ['a b'] } })],
    ['a tool that is not text', effect({ kind: 'training', training: { tools: [1] } })],
    ['a 201-character weapon', effect({ kind: 'training', training: { weapons: ['x'.repeat(201)] } })],
    ['languages that are not a list', effect({ kind: 'training', training: { languages: 'Turnip' } })],
    ['shields that are not yes or no', effect({ kind: 'training', training: { shields: 'yes' } })],
    ['raising an ability by 0', effect({ kind: 'ability', ability: 'str', value: 0, max: 20 })],
    ['raising an ability by 1.5', effect({ kind: 'ability', ability: 'str', value: 1.5, max: 20 })],
    ['raising an ability to 31', effect({ kind: 'ability', ability: 'str', value: 1, max: 31 })],
    ['raising an ability to 0', effect({ kind: 'ability', ability: 'str', value: 1, max: 0 })],
    ['a tracker with an odd id', tracker({ id: 'a:b' })],
    ['two trackers with one id', item({ features: [{ ...FEATURE, tracker: TRACKER }, { ...FEATURE, id: 'b', tracker: TRACKER }] })],
    ['an unknown tracker mode', tracker({ mode: 'dice' })],
    ['no maximum', tracker({ max: undefined })],
    ['a maximum of 1.5', tracker({ max: 1.5 })], ['a maximum of -1', tracker({ max: -1 })],
    ['a step of -1', tracker({ max: { 1: -1 } })], ['a step of 1.5', tracker({ max: { byLevel: { 1: 1.5 } } })],
    ['a maximum of -1 a level', tracker({ max: { perLevel: -1 } })],
    ['a least maximum of -1', tracker({ max: { ability: 'str', min: -1 } })],
    ['a rest of 0.5', tracker({ shortRest: 0.5 })], ['a rest of -1', tracker({ longRest: -1 })],
    ['a rest of "some"', tracker({ longRest: 'some' })], ['no rest', tracker({ shortRest: undefined })],
    ['two choices with one id', item({ choices: [CHOICE, CHOICE] })],
    ['a feature’s choice with the id of another', item({ choices: [CHOICE], features: [{ ...FEATURE, choices: [CHOICE] }] })],
    ['a choice with no kind', choice({ kind: undefined })],
    ['a count that is a number', choice({ count: 1 })], ['a count of 0.5', choice({ count: { 1: 0.5 } })],
    ['a maxEach of 1.5', choice({ maxEach: 1.5 })], ['a max of 31', choice({ max: 31 })],
    ['a distinct that is not text', choice({ distinct: 1 })],
    ['a label that is not text', choice({ label: null })],
    ['201 options', choice({ options: many(201, (i) => ({ id: `o${i}`, name: '' })) })],
    ['two options with one id', choice({ options: [CHOICE.options[0], CHOICE.options[0]] })],
    ['an option with a space in its id', option({ id: 'a b' })],
    ['a 20,001-character option text', option({ text: 'x'.repeat(20_001) })],
    ['a bad effect on an option', option({ effects: [{ ...BONUS, value: 0.5 }] })],
    ['a bad choice of an option', nested({ count: { 21: 1 } })],
    ['a bad option of an option’s choice', nested({ options: [{ id: '', name: 'x' }] })],
    ['two choices of an option with one id', option({ choices: [CHOICE, CHOICE] })],
    ['choices three deep', nested({ options: [{ id: 'a', name: 'A', choices: [CHOICE] }] })],
    ['a background skill that is not an id', item({ skills: [1] }, 'background')],
    ['a background with no tools', item({ tools: undefined }, 'background')],
    ['a Hit Die of 0', item({ hitDie: 0 }, 'class')], ['a Hit Die of 8.5', item({ hitDie: 8.5 }, 'class')],
    ['fixed hit points of 1.5', item({ fixedHp: 1.5 }, 'class')],
    ['an unknown class save', item({ saves: ['luck'] }, 'class')],
    ['unknown class armour', item({ armor: ['paper'] }, 'class')],
    ['class shields that are not yes or no', item({ shields: null }, 'class')],
    ['class weapons that are not text', item({ weapons: [{}] }, 'class')],
    ['a class with 201 features', item({ features: many(201, (i) => ({ ...FEATURE, id: `f${i}`, level: 20 })) }, 'class')],
    ['a class with 201 weapons', item({ weapons: many(201, () => 'Net') }, 'class')],
    ['a class feature for level 21', item({ features: [{ ...FEATURE, level: 21 }] }, 'class')],
    ['a Hit Die of 1000', item({ hitDie: 1000 }, 'class')],
    ['a subclass with a 20,001-character feature', item({ features: [{ ...FEATURE, text: 'x'.repeat(20_001) }] }, 'subclass')],
    // They become a character's own scores, which must be from 1 to 20.
    ['a suggested score of 21', item({ suggestedScores: { str: 21, dex: 1, con: 1, int: 1, wis: 1, cha: 1 } }, 'class')],
    ['a missing suggested score', item({ suggestedScores: { str: 15 } }, 'class')],
    ['subclasses from an odd id', item({ subclassesFrom: 'a:b' }, 'class')],
    ['a subclass with no classId', item({ classId: undefined }, 'subclass')],
    ['a subclass of an odd id', item({ classId: 'a:b' }, 'subclass')],
    ['spellcasting with an unknown ability', casts({ ability: 'luck' })],
    ['spellcasting with no slots', casts({ slots: undefined })],
    ['spellcasting that comes back at dawn', casts({ restore: 'dawn' })],
    ['a slot table for level 21', casts({ slots: { 21: { 1: 1 } } })],
    ['a slot table with spell level 10', casts({ slots: { 1: { 10: 1 } } })],
    ['a slot table with spell level 0', casts({ slots: { 1: { 0: 1 } } })],
    ['1000 slots', casts({ slots: { 1: { 1: 1000 } } })],
    ['-1 slots', casts({ slots: { 1: { 1: -1 } } })],
    ['__proto__ as a level of the slot table', casts({ slots: proto('{"1": 1}') })],
    ['__proto__ as a spell level', casts({ slots: { 1: proto('1') } })],
    ['a rest by level of -1', tracker({ shortRest: { byLevel: { 1: -1 } } })],
    ['a rest by level 21', tracker({ longRest: { byLevel: { 21: 'all' } } })],
    ['a filter with a negative level', filter({ min: -1 })],
    ['a filter up to level 10', filter({ max: 10 })],
    ['a filter up to something else', filter({ max: 'all' })],
    ['a filter with no lists', filter({ lists: undefined })],
    ['a filter with __proto__ as a level', filter({ lists: proto('["wizard"]') })],
    ['a filter with 201 lists', filter({ lists: { 1: many(201, (i) => `c${i}`) } })],
    ['a filter with 201 spells', filter({ also: many(201, (i) => `s${i}`) })],
    ['a filter with a spell that is not an id', filter({ also: ['a b'] })],
    ['a filter with an unknown school', filter({ schools: ['turnips'] })],
    ['a filter with ritual false', filter({ ritual: false })],
    ['a filter with a time that is not text', filter({ time: 1 })],
    ['a filter among something else', filter({ among: 'all' })],
    ['a filter that is not one', choice({ kind: 'spell', spells: ['light'] })],
    ['a book that is not yes', choice({ kind: 'spell', book: 'yes' })],
    ['an optional that is not yes', choice({ optional: 1 })],
    ['an always that is not yes', choice({ always: false })],
    ['a free casting with no rest', choice({ free: { uses: 1 } })],
    ['-1 free castings', choice({ free: { uses: -1, shortRest: 0, longRest: 'all' } })],
    ['an option for level 21', option({ level: 21 })], ['an option for level 0', option({ level: 0 })],
    ['an option that needs an odd id', option({ needs: 'a:b' })],
    ['an option picked 0 times', option({ repeat: 0 })], ['an option picked 1000 times', option({ repeat: 1000 })],
    ['spells to read that are not a list', feature({ spellsToRead: 'wish' })],
    ['a spell to read that is not an id', feature({ spellsToRead: ['a b'] })],
    ['201 spells to read', feature({ spellsToRead: many(201, (i) => `s${i}`) })],
    ['501 spells to read in all', item({ features: many(3, (i) => ({ ...FEATURE, id: `f${i}`, spellsToRead: many(167, (n) => `s${n}`) })) })],
    ['a tracker note that is not text', tracker({ note: 1 })],
    ['a 201-character tracker note', tracker({ note: 'x'.repeat(201) })],
    ['a choice note that is not text', choice({ note: ['x'] })],
    ['a 201-character choice note', choice({ note: 'x'.repeat(201) })],
    ['201 spells in a list', effect({ kind: 'spells', spells: { 1: many(201, (i) => `s${i}`) } })],
    ['spells given at __proto__', effect({ kind: 'spells', spells: proto('["light"]') })],
    ['a skill bonus on an odd id', effect({ kind: 'skillBonus', skills: ['a b'], value: 1 })],
    ['a skill bonus with no value', effect({ kind: 'skillBonus', skills: [] })],
    ['a size that is a number', effect({ kind: 'size', size: 1 })],
  ])('%s', (_, raw) => {
    expect(reasonFor(raw)).toBe('invalid');
  });

  test.each<[string, unknown]>([
    ['a later version', { schemaVersion: 4 }],
    ['an unknown kind of homebrew', { ...base, kind: 'spell' }],
    ['an unknown kind of effect', effect({ kind: 'resistance', damage: 'cold' })],
    ['an unknown kind of effect on an option', option({ effects: [{ kind: 'resistance' }] })],
    ['an unknown kind of choice', choice({ kind: 'beast' })],
    ['an unknown target', effect({ ...BONUS, target: 'damage' })],
    ['an unknown condition', effect({ ...BONUS, when: 'raging' })],
    ['one of those beside something else it cannot read', feature({ level: 25, effects: [{ kind: 'resistance' }] })],
  ])('as newer: %s', (_, raw) => {
    expect(reasonFor(raw)).toBe('newer');
  });
});
