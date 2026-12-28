import { describe, expect, test } from 'vitest';
import { builtIn } from '../content';
import { byId } from '../content/testHelpers';
import type { Choice, Effect, Feature, Tracker } from '../rules/types';
import { copyOf, newHomebrew, parseHomebrew, type Homebrew, type HomebrewKind } from './model';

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
    expect(parseHomebrew(JSON.parse(JSON.stringify(full)))).toEqual({ ok: true, value: full });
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
  ])('%s', (_, raw) => {
    expect(reasonFor(raw)).toBe('invalid');
  });

  test.each<[string, unknown]>([
    ['a later version', { schemaVersion: 2 }],
    ['an unknown kind of homebrew', { ...base, kind: 'spell' }],
    ['an unknown kind of effect', effect({ kind: 'resistance', damage: 'cold' })],
    ['an unknown kind of effect on an option', option({ effects: [{ kind: 'resistance' }] })],
    ['an unknown kind of choice', choice({ kind: 'spell' })],
    ['an unknown target', effect({ ...BONUS, target: 'damage' })],
    ['an unknown condition', effect({ ...BONUS, when: 'raging' })],
    ['one of those beside something else it cannot read', feature({ level: 25, effects: [{ kind: 'resistance' }] })],
  ])('as newer: %s', (_, raw) => {
    expect(reasonFor(raw)).toBe('newer');
  });
});
