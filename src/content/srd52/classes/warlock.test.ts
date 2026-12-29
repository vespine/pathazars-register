import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive, rest, type Sheet } from '../../../rules/derive';
import { valueAt } from '../../../rules/types';
import { buildLibrary, builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, testGivenSpells, type CasterRow } from '../../testHelpers';
import { fiend, warlock } from './warlock';

const SUGGESTED = { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 };
const INVOCATIONS = 'warlock:eldritch-invocations';

/** A Dwarf Soldier Warlock with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Mallow', speciesId: 'dwarf', classId: 'warlock', backgroundId: 'soldier', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => sheet(changes).choices.find((a) => a.key === key)!;
const onSheet = (s: Sheet, key: string) => s.features.find((f) => f.key === key);
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);

/** The slots of one level, such as three of level 5, as the shared table wants them. */
const pact = (slots: number, level: number) => [...Array<number>(level - 1).fill(0), slots];

/** The Warlock Features table, page 71, as printed: features, Eldritch Invocations, Cantrips, Prepared Spells, Spell Slots and Slot Level. */
const TABLE: CasterRow<number>[] = [
  [['Eldritch Invocations', 'Pact Magic'], 1, 2, 2, pact(1, 1)],
  [['Magical Cunning'], 3, 2, 3, pact(2, 1)],
  [['Warlock Subclass'], 3, 2, 4, pact(2, 2)],
  [['Ability Score Improvement'], 3, 3, 5, pact(2, 2)],
  [[], 5, 3, 6, pact(2, 3)],
  [[], 5, 3, 7, pact(2, 3)],
  [[], 6, 3, 8, pact(2, 4)],
  [['Ability Score Improvement (level 8)'], 6, 3, 9, pact(2, 4)],
  [['Contact Patron'], 7, 3, 10, pact(2, 5)],
  [[], 7, 4, 10, pact(2, 5)],
  [['Mystic Arcanum (level 6 spell)'], 7, 4, 11, pact(3, 5)],
  [['Ability Score Improvement (level 12)'], 8, 4, 11, pact(3, 5)],
  [['Mystic Arcanum (level 7 spell)'], 8, 4, 12, pact(3, 5)],
  [[], 8, 4, 12, pact(3, 5)],
  [['Mystic Arcanum (level 8 spell)'], 9, 4, 13, pact(3, 5)],
  [['Ability Score Improvement (level 16)'], 9, 4, 13, pact(3, 5)],
  [['Mystic Arcanum (level 9 spell)'], 9, 4, 14, pact(4, 5)],
  [[], 10, 4, 14, pact(4, 5)],
  [['Epic Boon'], 10, 4, 15, pact(4, 5)],
  [['Eldritch Master'], 10, 4, 15, pact(4, 5)],
];

describe('Warlock', () => {
  test('core traits', () => {
    expect(warlock).toMatchObject({
      id: 'warlock', name: 'Warlock', hitDie: 8, fixedHp: 5, saves: ['wis', 'cha'],
      weapons: ['Simple weapons'], armor: ['light'], shields: false, tools: [], suggestedScores: SUGGESTED,
    });
  });

  test('chooses 2 of its skills and an equipment package', () => {
    expect(choice(warlock, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(choice(warlock, 'skills').options.map((o) => o.id)).toEqual([
      'arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion',
    ]);
    const equipment = choice(warlock, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Leather Armor, Sickle, 2 Daggers, Arcane Focus (orb), Book (occult lore), Scholar’s Pack, 15 GP'],
      ['B', '100 GP'],
    ]);
  });

  testCasterTable(warlock, (s) => s.choices.find((a) => a.key === INVOCATIONS)!.count, TABLE);

  test('has all its slots of one level, two of level 1 and then two of level 2', () => {
    const slots = (level: number) => sheet({ level }).castings[0]!.slots.map((s) => [s.level, s.max]);
    expect([2, 3].map(slots)).toEqual([[[1, 2]], [[2, 2]]]);
  });

  test('casts with Charisma, with slots back on a Short Rest too', () => {
    const key = 'warlock:pact-magic';
    const spent = character({ level: 5, trackersUsed: { [`${key}/slots-3`]: 2 } });
    expect(derive(spent, library).castings).toMatchObject([
      { key, ability: 'cha', restore: 'short', dc: 13, attack: 5, slots: [{ level: 3, max: 2, used: 2 }] },
    ]);
    const left = (kind: 'short' | 'long') => derive(rest(spent, kind, library), library).castings[0]!.slots[0]!.used;
    expect([left('short'), left('long')]).toEqual([0, 0]);
  });

  test('prepares Warlock spells up to its slot level', () => {
    const ids = (level: number) => offers({ level }, 'warlock:prepared').choice.options.map((o) => o.id);
    expect([1, 3, 6, 20].map((level) => levelsOf(ids(level)))).toEqual([[1], [1, 2], [1, 2, 3], [1, 2, 3, 4, 5]]);
    for (const id of ids(20)) expect(byId(library.spells, id).lists, id).toContain('warlock');
  });

  test('Magical Cunning brings back half the slots, and at level 20 all, once a Long Rest', () => {
    const cunning = (level: number) => onSheet(sheet({ level }), 'warlock:magical-cunning');
    expect(cunning(1)).toBeUndefined();
    expect(steps((level) => cunning(level)?.column?.value).slice(1)).toEqual([[2, '1'], [11, '2'], [20, 'all']]);
    // Half of what it has, rounded up.
    for (let level = 2; level < 20; level++) {
      expect(cunning(level)!.column!.value, `level ${level}`).toBe(String(Math.ceil(sheet({ level }).castings[0]!.slots[0]!.max / 2)));
    }
    expect(feature(warlock, 'magical-cunning').tracker).toMatchObject({ max: 1, shortRest: 0, longRest: 'all', note: 'Untick the slots yourself.' });
  });

  test('Contact Patron casts Contact Other Plane once a Long Rest', () => {
    const spell = (level: number) => sheet({ level }).spells.find((s) => s.spell.id === 'contact-other-plane');
    expect(spell(8)).toBeUndefined();
    expect(spell(9)).toMatchObject({ from: 'Contact Patron', always: true, ability: 'cha', free: { max: 1, shortRest: 0, longRest: 'all' } });
  });

  test('improves ability scores at levels 4, 8, 12 and 16, and is told of Boon of Fate', () => {
    expect(feature(warlock, 'ability-score-improvement').text).toContain('at Warlock levels 8, 12, and 16.');
    expect(feature(warlock, 'epic-boon').text).toContain('Boon of Fate is recommended.');
  });

  test('isn’t offered Boon of Spell Recall, which would do nothing for its slots', () => {
    expect(choice(warlock, 'epic-boon').options.map((o) => o.id)).not.toContain('spell-recall');
    expect(sheet({ level: 19 }).castings[0]!.slots.filter((s) => s.level <= 4)).toEqual([]);
  });

  test('says in plain words what an invocation is, and what its slots do', () => {
    expect(choice(warlock, 'eldritch-invocations').note).toContain('An invocation is a secret from your patron');
    expect(choice(warlock, 'prepared').note).toContain('slots are always of the highest level');
  });

  test('a copy opens again, and works like the original', () => {
    const copy = copyOf('class', warlock);
    expect(parseHomebrew(JSON.parse(JSON.stringify(copy)))).toEqual({ ok: true, value: copy });
    expect(copy.schemaVersion).toBe(3);
    const picks = (id: string) => ({
      [`${id}:eldritch-invocations`]: ['pact-of-the-blade', 'thirsting-blade', 'agonizing-blast', 'alert'],
      [`${id}:cantrips`]: ['eldritch-blast'], [`${id}:eldritch-invocations/agonizing-blast/cantrip`]: ['eldritch-blast'],
      [`${id}:mystic-arcanum-6`]: ['eyebite'], [`${id}:subclass`]: ['fiend'],
    });
    const of = (id: string, lib = library) => derive(character({ level: 11, classId: id, choices: picks(id) }), lib);
    const counted = (s: Sheet) => [s.choices.map((a) => a.chosen), s.spells.map((x) => x.spell.id), s.initiative, s.castings.map((c) => c.slots.map((x) => x.max))];
    expect(counted(of(copy.id, buildLibrary([copy])))).toEqual(counted(of('warlock')));
  });
});

describe('Mystic Arcanum', () => {
  test.each([[6, 11], [7, 13], [8, 15], [9, 17]])('asks for a level %i Warlock spell from level %i, free once a Long Rest', (spellLevel, level) => {
    const id = `mystic-arcanum-${spellLevel}`;
    const key = `warlock:${id}`;
    expect(offers({ level: level - 1 }, key)).toBeUndefined();
    const options = offers({ level }, key).choice.options.map((o) => o.id);
    expect(options).toEqual(library.spells.filter((s) => s.level === spellLevel && s.lists.includes('warlock')).map((s) => s.id));
    // No slot of its level, and it isn't one of those he prepares.
    expect(levelsOf(offers({ level }, 'warlock:prepared').choice.options.map((o) => o.id)).at(-1)).toBe(5);

    const free = `${key}/free-${options[0]}`;
    const spent = character({ level, choices: { [key]: [options[0]!] }, trackersUsed: { [free]: 1 } });
    const now = (c: Character) => derive(c, library).spells.find((s) => s.spell.id === options[0]);
    expect(now(spent)).toMatchObject({ from: `Mystic Arcanum (level ${spellLevel} spell)`, ability: 'cha', free: { key: free, max: 1, used: 1 } });
    expect(now(rest(spent, 'short', library))).toMatchObject({ free: { used: 1 } });
    expect(now(rest(spent, 'long', library))).toMatchObject({ free: { used: 0 } });
  });
});

describe('Fiend Patron', () => {
  test('gains its features at the right levels', () => {
    expect(fiend).toMatchObject({ id: 'fiend', name: 'Fiend Patron', classId: 'warlock' });
    expect(fiend.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'dark-ones-blessing', 'Dark One’s Blessing'],
      [3, 'fiend-spells', 'Fiend Spells'],
      [6, 'dark-ones-own-luck', 'Dark One’s Own Luck'],
      [10, 'fiendish-resilience', 'Fiendish Resilience'],
      [14, 'hurl-through-hell', 'Hurl Through Hell'],
    ]);
  });

  test('is introduced by its tagline and a paragraph', () => {
    const [tagline, ...paragraphs] = fiend.description!.split('\n');
    expect(tagline).toBe('Make a Deal with the Lower Planes');
    expect(paragraphs).toEqual([expect.stringMatching(/^Your pact draws .* against those aims\.$/)]);
  });

  testGivenSpells(fiend, {
    3: ['burning-hands', 'command', 'scorching-ray', 'suggestion'],
    5: ['fireball', 'stinking-cloud'],
    7: ['fire-shield', 'wall-of-fire'],
    9: ['geas', 'insect-plague'],
  });

  test('its text names the same spells, cast with Charisma', () => {
    const { text, effects } = feature(fiend, 'fiend-spells');
    const [effect] = effects!;
    if (effect?.kind !== 'spells') throw new Error('gives no spells');
    for (const [level, ids] of Object.entries(effect.spells)) {
      expect(text).toContain(`Level ${level}: ${ids.map((id) => byId(library.spells, id).name).join(', ')}`);
    }
    const given = sheet({ level: 9, choices: { 'warlock:subclass': ['fiend'] } }).spells.filter((s) => s.from === 'Fiend Spells');
    expect(given.map((s) => s.ability)).toEqual(Array(10).fill('cha'));
  });

  test('has Dark One’s Own Luck as often as its Charisma modifier, at least once', () => {
    const luck = (cha: number) =>
      onSheet(sheet({ level: 6, baseScores: { ...SUGGESTED, cha }, choices: { 'warlock:subclass': ['fiend'] } }), 'fiend:dark-ones-own-luck')!.tracker!;
    expect([8, 10, 15, 20].map((cha) => luck(cha).max)).toEqual([1, 1, 2, 5]);
    expect(feature(fiend, 'dark-ones-own-luck').tracker).toMatchObject({ shortRest: 0, longRest: 'all' });
  });

  test('Fiendish Resilience is against any type of damage but Force', () => {
    const types = choice(fiend, 'fiendish-resilience').options.map((o) => o.name);
    expect(types).toHaveLength(12);
    expect(types).not.toContain('Force');
  });

  test('Hurl Through Hell works once a Long Rest, and says what else brings it back', () => {
    expect(feature(fiend, 'hurl-through-hell').tracker).toMatchObject({
      max: 1, shortRest: 0, longRest: 'all', note: 'Spending a Pact Magic spell slot restores it too.',
    });
  });
});

describe('Mallow, a finished Dwarf Soldier of the Fiend', () => {
  // Every pick she makes by level 20, in the order she makes them. Lower levels use the first of them.
  const choices = {
    'common:languages': ['elvish', 'halfling'],
    'soldier:ability-scores': ['con', 'con', 'dex'],
    'soldier:gaming-set': ['dice'],
    'soldier:equipment': ['a'],
    'warlock:skills': ['arcana', 'deception'],
    'warlock:equipment': ['a'],
    [INVOCATIONS]: [
      'pact-of-the-tome', // 1 at level 1
      'agonizing-blast', 'devils-sight', // 3 at level 2
      'repelling-blast', 'one-with-shadows', // 5 at level 5
      'whispers-of-the-grave', // 6 at level 7
      'alert', // 7 at level 9
      'gift-of-the-protectors', 'witch-sight', 'agonizing-blast', // 8, 9 and 10 at levels 12, 15 and 18
    ],
    [`${INVOCATIONS}/pact-of-the-tome/cantrips`]: ['guidance', 'light', 'fire-bolt'],
    [`${INVOCATIONS}/pact-of-the-tome/rituals`]: ['find-familiar', 'alarm'],
    [`${INVOCATIONS}/agonizing-blast/cantrip`]: ['eldritch-blast', 'fire-bolt'],
    [`${INVOCATIONS}/repelling-blast/cantrip`]: ['eldritch-blast'],
    'warlock:cantrips': ['eldritch-blast', 'prestidigitation', 'mage-hand', 'chill-touch'],
    'warlock:prepared': [
      'charm-person', 'hex', // 2 at level 1
      'bane', 'misty-step', 'invisibility', 'counterspell', // 6 at level 5
      'fly', 'banishment', 'dimension-door', 'hold-monster', 'scrying', // 11 at level 11
      'dream', 'tongues', 'fear', 'blight', // 15 at level 20
    ],
    'warlock:subclass': ['fiend'],
    'fiend:fiendish-resilience': ['fire'],
    'warlock:mystic-arcanum-6': ['eyebite'],
    'warlock:mystic-arcanum-7': ['plane-shift'],
    'warlock:mystic-arcanum-8': ['glibness'],
    'warlock:mystic-arcanum-9': ['foresight'],
    'warlock:ability-score-improvement': ['cha', 'dex'],
    'warlock:ability-score-improvement-8': ['cha', 'cha'],
    'warlock:ability-score-improvement-12': ['cha', 'cha'],
    'warlock:ability-score-improvement-16': ['con', 'dex'],
    'warlock:epic-boon': ['fate'],
    'warlock:epic-boon/fate/ability-score': ['cha'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices, armorId: 'leather' });
    const [casting] = s.castings;
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative, speed: s.speed,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => [x.level, x.max]),
      luck: onSheet(s, 'fiend:dark-ones-own-luck')?.tracker?.max,
      invocations: s.choices.find((a) => a.key === INVOCATIONS)!.chosen.length,
      // Cantrips, those with a level that take a slot or are free by choice, those cast at will, and those always prepared.
      spells: [
        s.spells.filter((x) => x.spell.level === 0).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always && x.free !== 'atWill').length,
        s.spells.filter((x) => x.free === 'atWill').length,
        s.spells.filter((x) => x.always).length,
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Dex 14 + 1 = 15 (+2), Con 13 + 2 = 15 (+2), Cha 15 (+2).
    expect(numbers(1)).toEqual({
      scores: [8, 15, 15, 12, 10, 15],
      saves: [-1, 2, 2, 1, 2, 4], // Wis 0 + 2, Cha 2 + 2
      hp: 11, // 8 + 2, and 1 for Dwarven Toughness
      ac: 13, // leather 11 + 2
      initiative: 2, speed: 30,
      dc: 12, attack: 4,
      slots: [[1, 1]], luck: undefined, invocations: 1,
      spells: [5, 4, 0, 0], // 2 and the tome's 3; 2 and the tome's 2
    });
  });

  test('level 5', () => {
    // Proficiency +3. Dex 16 (+3), Cha 16 (+3).
    expect(numbers(5)).toEqual({
      scores: [8, 16, 15, 12, 10, 16],
      saves: [-1, 3, 2, 1, 3, 6],
      hp: 43, // 11, then 4 × (5 + 2 + 1)
      ac: 14,
      initiative: 3, speed: 30,
      dc: 14, attack: 6,
      slots: [[3, 2]], luck: undefined, invocations: 5,
      spells: [6, 8, 1, 6], // 3 and 3; 6 and 2; Invisibility; 6 of the Fiend
    });
  });

  test('level 11', () => {
    // Proficiency +4. Cha 18 (+4). Alert adds 4 to Initiative.
    expect(numbers(11)).toEqual({
      scores: [8, 16, 15, 12, 10, 18],
      saves: [-1, 3, 2, 1, 4, 8],
      hp: 91, // 11, then 10 × (5 + 2 + 1)
      ac: 14,
      initiative: 7, speed: 30,
      dc: 16, attack: 8,
      slots: [[5, 3]], luck: 4, invocations: 7,
      spells: [7, 14, 2, 11], // 4 and 3; 11, 2 and the arcanum; 2 at will; 10 of the Fiend and Contact Other Plane
    });
  });

  test('level 20', () => {
    // Proficiency +6. Dex 17 (+3), Con 16 (+3), Cha 21 (+5).
    expect(numbers(20)).toEqual({
      scores: [8, 17, 16, 12, 10, 21],
      saves: [-1, 3, 3, 1, 6, 11],
      hp: 183, // 8 + 3 + 1, then 19 × (5 + 3 + 1)
      ac: 14,
      initiative: 9, speed: 30,
      dc: 19, attack: 11,
      slots: [[5, 4]], luck: 5, invocations: 10,
      spells: [7, 21, 2, 11], // 15, 2 and 4 arcana
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(warlock, 'prepared').count, 20)).toBe(choices['warlock:prepared'].length);
  });

  test('without the Pact of the Tome, what came from it goes too, and comes back with it', () => {
    const without = { ...choices, [INVOCATIONS]: choices[INVOCATIONS]!.filter((id) => id !== 'pact-of-the-tome') };
    const s = sheet({ level: 20, choices: without });
    const counted = s.choices.find((a) => a.key === INVOCATIONS)!.chosen;
    expect(counted).not.toContain('gift-of-the-protectors');
    // Fire Bolt was a cantrip of the book.
    expect(s.choices.find((a) => a.key === `${INVOCATIONS}/agonizing-blast/cantrip`)!.chosen).toEqual(['eldritch-blast']);
    expect(s.holes.map((h) => h.id)).toEqual([INVOCATIONS, `${INVOCATIONS}/agonizing-blast/cantrip`]);
    expect(s.spells.map((x) => x.spell.id)).not.toContain('find-familiar');
  });
});
