import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest, type Sheet } from '../../../rules/derive';
import { valueAt } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, type CasterRow } from '../../testHelpers';
import { hunter, ranger } from './ranger';

const SUGGESTED = { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 };
const FREE_MARK = 'ranger:favored-enemy/free-hunters-mark';

/** A Dragonborn Criminal Ranger with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Rill', speciesId: 'dragonborn', classId: 'ranger', backgroundId: 'criminal', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);
const mark = ({ spells }: Sheet) => spells.find((s) => s.spell.id === 'hunters-mark');
/** How often he can cast Hunter's Mark without a slot. */
const freeMarks = (s: Sheet) => {
  const free = mark(s)?.free;
  return typeof free === 'object' ? free.max : null;
};

/** The Ranger Features table, page 58, as printed: features, Favored Enemy, Prepared Spells, slots by spell level. */
const TABLE: CasterRow<number | null>[] = [
  [['Spellcasting', 'Favored Enemy', 'Weapon Mastery'], 2, null, 2, [2]],
  [['Deft Explorer', 'Fighting Style'], 2, null, 3, [2]],
  [['Ranger Subclass'], 2, null, 4, [3]],
  [['Ability Score Improvement'], 2, null, 5, [3]],
  [['Extra Attack'], 3, null, 6, [4, 2]],
  [['Roving'], 3, null, 6, [4, 2]],
  [[], 3, null, 7, [4, 3]],
  [['Ability Score Improvement (level 8)'], 3, null, 7, [4, 3]],
  [['Expertise'], 4, null, 9, [4, 3, 2]],
  [['Tireless'], 4, null, 9, [4, 3, 2]],
  [[], 4, null, 10, [4, 3, 3]],
  [['Ability Score Improvement (level 12)'], 4, null, 10, [4, 3, 3]],
  [['Relentless Hunter'], 5, null, 11, [4, 3, 3, 1]],
  [['Nature’s Veil'], 5, null, 11, [4, 3, 3, 1]],
  [[], 5, null, 12, [4, 3, 3, 2]],
  [['Ability Score Improvement (level 16)'], 5, null, 12, [4, 3, 3, 2]],
  [['Precise Hunter'], 6, null, 14, [4, 3, 3, 3, 1]],
  [['Feral Senses'], 6, null, 14, [4, 3, 3, 3, 1]],
  [['Epic Boon'], 6, null, 15, [4, 3, 3, 3, 2]],
  [['Foe Slayer'], 6, null, 15, [4, 3, 3, 3, 2]],
];

describe('Ranger', () => {
  test('core traits', () => {
    expect(ranger).toMatchObject({
      id: 'ranger', name: 'Ranger', hitDie: 10, fixedHp: 6, saves: ['str', 'dex'],
      weapons: ['Simple weapons', 'Martial weapons'], armor: ['light', 'medium'], shields: true, tools: [],
      suggestedScores: SUGGESTED,
    });
  });

  test('chooses 3 of its skills, an equipment package and 2 kinds of weapon to master', () => {
    expect(choice(ranger, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 3 } });
    expect(choice(ranger, 'skills').options.map((o) => o.id)).toEqual([
      'animal-handling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival',
    ]);
    const equipment = choice(ranger, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Studded Leather Armor, Scimitar, Shortsword, Longbow, 20 Arrows, Quiver, Druidic Focus (sprig of mistletoe), Explorer’s Pack, 7 GP'],
      ['B', '150 GP'],
    ]);
    const mastery = choice(ranger, 'weapon-mastery');
    expect(mastery.count).toEqual({ 1: 2 });
    expect(mastery.options.map((o) => o.id)).toEqual(expect.arrayContaining(['longbow', 'shortsword', 'scimitar', 'longsword']));
  });

  testCasterTable(ranger, freeMarks, TABLE);

  test('casts with Wisdom, from the Ranger list alone, with slots back on a Long Rest', () => {
    expect(sheet().castings).toMatchObject([{ key: 'ranger:spellcasting', ability: 'wis', restore: 'long', dc: 12, attack: 4 }]);
    const ids = offers({ level: 9 }, 'ranger:prepared').choice.options.map((o) => o.id);
    expect(levelsOf(ids)).toEqual([1, 2, 3]);
    for (const id of ids) expect(byId(library.spells, id).lists, id).toContain('ranger');
  });

  test('always has Hunter’s Mark, whose free castings come back on a Long Rest alone', () => {
    const spent = character({ trackersUsed: { [FREE_MARK]: 2 } });
    const now = (c: Character) => mark(derive(c, library));
    expect(now(spent)).toMatchObject({ from: 'Favored Enemy', always: true, ability: 'wis', free: { key: FREE_MARK, max: 2, used: 2 } });
    expect(now(rest(spent, 'short', library))).toMatchObject({ free: { used: 2 } });
    expect(now(rest(spent, 'long', library))).toMatchObject({ free: { used: 0 } });
    expect(offers({}, 'ranger:prepared').unavailable).toEqual(['hunters-mark']);
  });

  test('says how many free castings Favored Enemy gives, as many as there are boxes', () => {
    for (const [level, count] of [[1, 2], [4, 2], [5, 3], [9, 4], [13, 5], [17, 6], [20, 6]] as const) {
      const s = sheet({ level });
      expect(s.features.find((f) => f.key === 'ranger:favored-enemy')!.column, `level ${level}`).toEqual({ name: 'Free castings', value: `${count}` });
      expect(freeMarks(s)).toBe(count);
    }
  });

  test('improves ability scores at levels 4, 8, 12 and 16, and is told of Boon of Dimensional Travel', () => {
    expect(feature(ranger, 'ability-score-improvement').text).toContain('at Ranger levels 8, 12, and 16.');
    expect(feature(ranger, 'epic-boon').text).toContain('Boon of Dimensional Travel is recommended.');
  });
});

describe('Deft Explorer and Expertise', () => {
  const skills = { 'ranger:skills': ['nature', 'perception', 'survival'] };

  test('Expertise in 1 skill from level 2, and in 2 others from level 9', () => {
    const asked = (level: number) =>
      sheet({ level }).choices.filter((a) => a.choice.kind === 'expertise').map((a) => [a.choice.label, a.count]);
    expect(steps((level) => JSON.stringify(asked(level))).map(([level]) => level)).toEqual([1, 2, 9]);
    expect(asked(1)).toEqual([]);
    expect(asked(2)).toEqual([['Deft Explorer: Expertise', 1]]);
    expect(asked(9)).toEqual([['Deft Explorer: Expertise', 1], ['Expertise', 2]]);
  });

  test('the second Expertise can’t take the skill of the first', () => {
    const choices = { ...skills, 'ranger:deft-explorer-expertise': ['perception'], 'ranger:expertise': ['perception', 'stealth', 'survival'] };
    const second = offers({ level: 9, choices }, 'ranger:expertise');
    expect(second.unavailable).toEqual(['perception']);
    expect(second.chosen).toEqual(['stealth', 'survival']);
  });

  test('teaches 2 languages of any table, but not one he knows', () => {
    const key = 'ranger:deft-explorer-languages';
    expect(sheet({ level: 1 }).choices.map((a) => a.key)).not.toContain(key);
    const choices = { [key]: ['sylvan', 'giant'], 'common:languages': ['giant', 'elvish', 'orc'] };
    const own = offers({ level: 2, choices }, key);
    expect(own.count).toBe(2);
    expect(own.choice.options).toHaveLength(18);
    expect(sheet({ level: 2, choices }).proficiencies.languages).toEqual(['Common', 'Sylvan', 'Giant', 'Elvish', 'Orc']);
  });
});

describe('Fighting Style', () => {
  const cantrips = 'ranger:fighting-style/druidic-warrior/cantrips';

  test('offers the four styles, then Druidic Warrior', () => {
    expect(choice(ranger, 'fighting-style').options.map((o) => o.name)).toEqual([
      'Archery', 'Defense', 'Great Weapon Fighting', 'Two-Weapon Fighting', 'Druidic Warrior',
    ]);
  });

  test('Druidic Warrior asks for 2 Druid cantrips, cast with Wisdom', () => {
    const picked = { 'ranger:fighting-style': ['druidic-warrior'] };
    expect(sheet({ level: 2, choices: picked }).holes).toContainEqual({
      id: cantrips, label: 'Druidic Warrior cantrips', missing: 2, choiceKey: cantrips,
    });
    const choices = { ...picked, [cantrips]: ['guidance', 'starry-wisp'] };
    const offered = offers({ level: 2, choices }, cantrips).choice.options.map((o) => o.id);
    expect(levelsOf(offered)).toEqual([0]);
    for (const id of offered) expect(byId(library.spells, id).lists, id).toContain('druid');
    const known = sheet({ level: 2, choices }).spells.filter((s) => s.spell.level === 0);
    expect(known.map((s) => [s.spell.id, s.from, s.ability, s.attack])).toEqual([
      ['guidance', 'Druidic Warrior', 'wis', 4], ['starry-wisp', 'Druidic Warrior', 'wis', 4],
    ]);
  });
});

describe('Roving, Tireless and Nature’s Veil', () => {
  test('Roving adds 10 feet from level 6, but not in Heavy armor', () => {
    const speed = (level: number, armorId: string | null) => sheet({ level, armorId, baseScores: { ...SUGGESTED, str: 15 } }).speed;
    expect([speed(5, null), speed(6, null), speed(6, 'half-plate'), speed(6, 'chain-mail')]).toEqual([30, 40, 40, 30]);
  });

  test.each([['tireless', 10], ['natures-veil', 14]])('%s works as often as the Wisdom modifier, once at least', (id, level) => {
    const key = `ranger:${id}`;
    const uses = (c: Character) => derive(c, library).features.find((f) => f.key === key)?.tracker;
    const at = (wis: number) => character({ level, baseScores: { ...SUGGESTED, wis } });
    expect(uses({ ...at(14), level: level - 1 })).toBeUndefined();
    expect([6, 10, 14, 20].map((wis) => uses(at(wis))!.max)).toEqual([1, 1, 2, 5]);
    const spent = { ...at(14), trackersUsed: { [key]: 2 } };
    expect(uses(rest(spent, 'short', library))!.used).toBe(2);
    expect(uses(rest(spent, 'long', library))!.used).toBe(0);
  });

  test('Tireless says what each use gives', () => {
    expect(feature(ranger, 'tireless').tracker!.note).toBe('Each gives 1d8 + your Wisdom modifier in Temporary Hit Points.');
  });
});

describe('Hunter', () => {
  test('gains its features at the right levels', () => {
    expect(hunter).toMatchObject({ id: 'hunter', name: 'Hunter', classId: 'ranger' });
    expect(hunter.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'hunters-lore', 'Hunter’s Lore'],
      [3, 'hunters-prey', 'Hunter’s Prey'],
      [7, 'defensive-tactics', 'Defensive Tactics'],
      [11, 'superior-hunters-prey', 'Superior Hunter’s Prey'],
      [15, 'superior-hunters-defense', 'Superior Hunter’s Defense'],
    ]);
  });

  test('is introduced by its tagline and a paragraph', () => {
    const [tagline, intro, ...more] = hunter.description!.split('\n');
    expect(tagline).toBe('Protect Nature and People from Destruction');
    expect(intro).toMatch(/^You stalk prey .* would destroy them\.$/);
    expect(more).toEqual([]);
  });

  test('picks one of two for Hunter’s Prey and for Defensive Tactics', () => {
    for (const [id, options] of [
      ['hunters-prey', ['Colossus Slayer', 'Horde Breaker']],
      ['defensive-tactics', ['Escape the Horde', 'Multiattack Defense']],
    ] as const) {
      expect(choice(hunter, id)).toMatchObject({ kind: 'plain', count: { 1: 1 } });
      expect(choice(hunter, id).options.map((o) => o.name)).toEqual(options);
    }
    const choices = { 'ranger:subclass': ['hunter'], 'hunter:defensive-tactics': ['multiattack-defense'] };
    const tactics = (level: number) => sheet({ level, choices }).features.find((f) => f.key === 'hunter:defensive-tactics');
    expect(tactics(6)).toBeUndefined();
    expect(tactics(7)!.picks.map((o) => o.name)).toEqual(['Multiattack Defense']);
  });
});

describe('Rill, a finished Dragonborn Criminal and Hunter', () => {
  // Every pick he makes by level 20, in the order he makes them. Lower levels use the first of them.
  const choices = {
    'dragonborn:draconic-ancestry': ['brass'],
    'common:languages': ['elvish', 'halfling'],
    'criminal:ability-scores': ['dex', 'dex', 'con'],
    'criminal:equipment': ['a'],
    'ranger:skills': ['nature', 'perception', 'survival'],
    'ranger:equipment': ['a'],
    'ranger:weapon-mastery': ['longbow', 'shortsword'],
    'ranger:prepared': [
      'cure-wounds', 'ensnaring-strike', // 2 at level 1
      'goodberry', 'longstrider', 'entangle', 'pass-without-trace', // 6 at level 5
      'spike-growth', 'silence', 'conjure-animals', 'water-breathing', // 10 at level 11
      'freedom-of-movement', 'stoneskin', 'locate-creature', 'tree-stride', 'commune-with-nature', // 15 at level 20
    ],
    'ranger:deft-explorer-expertise': ['perception'],
    'ranger:deft-explorer-languages': ['sylvan', 'primordial'],
    'ranger:fighting-style': ['druidic-warrior'],
    'ranger:fighting-style/druidic-warrior/cantrips': ['guidance', 'starry-wisp'],
    'ranger:subclass': ['hunter'],
    'hunter:hunters-prey': ['colossus-slayer'],
    'hunter:defensive-tactics': ['escape-the-horde'],
    'ranger:expertise': ['stealth', 'survival'],
    'ranger:ability-score-improvement': ['wis', 'wis'],
    'ranger:ability-score-improvement-8': ['dex', 'con'],
    'ranger:ability-score-improvement-12': ['dex', 'dex'],
    'ranger:ability-score-improvement-16': ['wis', 'wis'],
    'ranger:epic-boon': ['dimensional-travel'],
    'ranger:epic-boon/dimensional-travel/ability-score': ['con'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices, armorId: 'studded-leather' });
    const [casting] = s.castings;
    const uses = (key: string) => s.features.find((f) => f.key === key)?.tracker?.max;
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative, speed: s.speed,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      marks: freeMarks(s), tireless: uses('ranger:tireless'), veil: uses('ranger:natures-veil'),
      skills: Object.fromEntries(['perception', 'stealth', 'survival', 'nature'].map((id) => [id, byId(s.skills, id).bonus])),
      // Cantrips, those he prepared, and those always prepared.
      spells: [
        s.spells.filter((x) => x.spell.level === 0).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always).length,
        s.spells.filter((x) => x.always).map((x) => x.spell.id),
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Dex 15 + 2 = 17 (+3), Con 13 + 1 = 14 (+2), Wis 14 (+2).
    expect(numbers(1)).toEqual({
      scores: [12, 17, 14, 8, 14, 10],
      saves: [3, 5, 2, -1, 2, 0], // Str 1 + 2, Dex 3 + 2
      hp: 12, // 10 + 2
      ac: 15, // studded leather 12 + 3
      initiative: 5, // 3, and 2 for Alert
      speed: 30,
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      marks: 2, tireless: undefined, veil: undefined,
      skills: { perception: 4, stealth: 5, survival: 4, nature: 1 }, // 2 + 2, 3 + 2, 2 + 2, -1 + 2
      spells: [0, 2, ['hunters-mark']],
    });
  });

  test('level 5', () => {
    // Proficiency +3. Wis 14 + 2 = 16 (+3).
    expect(numbers(5)).toEqual({
      scores: [12, 17, 14, 8, 16, 10],
      saves: [4, 6, 2, -1, 3, 0], // Str 1 + 3, Dex 3 + 3
      hp: 44, // 12, then 4 × (6 + 2)
      ac: 15,
      initiative: 6,
      speed: 30,
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 2],
      marks: 3, tireless: undefined, veil: undefined,
      skills: { perception: 9, stealth: 6, survival: 6, nature: 2 }, // Expertise: 3 + 3 × 2
      spells: [2, 6, ['hunters-mark']],
    });
  });

  test('level 11', () => {
    // Proficiency +4. Dex 17 + 1 = 18 (+4), Con 14 + 1 = 15 (+2).
    expect(numbers(11)).toEqual({
      scores: [12, 18, 15, 8, 16, 10],
      saves: [5, 8, 2, -1, 3, 0], // Str 1 + 4, Dex 4 + 4
      hp: 92, // 12, then 10 × (6 + 2)
      ac: 16, // 12 + 4
      initiative: 8,
      speed: 40, // Roving
      dc: 15, attack: 7, // 8 + 4 + 3, and 4 + 3
      slots: [4, 3, 3],
      marks: 4, tireless: 3, veil: undefined,
      skills: { perception: 11, stealth: 12, survival: 11, nature: 3 }, // Expertise: 3 + 4 × 2, 4 + 4 × 2
      spells: [2, 10, ['hunters-mark']],
    });
  });

  test('level 20', () => {
    // Proficiency +6. Dex 18 + 2 = 20 (+5), Con 15 + 1 = 16 (+3), Wis 16 + 2 = 18 (+4).
    expect(numbers(20)).toEqual({
      scores: [12, 20, 16, 8, 18, 10],
      saves: [7, 11, 3, -1, 4, 0], // Str 1 + 6, Dex 5 + 6
      hp: 184, // 10 + 3, then 19 × (6 + 3)
      ac: 17, // 12 + 5
      initiative: 11,
      speed: 40,
      dc: 18, attack: 10, // 8 + 6 + 4, and 6 + 4
      slots: [4, 3, 3, 3, 2],
      marks: 6, tireless: 4, veil: 4,
      skills: { perception: 16, stealth: 17, survival: 16, nature: 5 }, // Expertise: 4 + 6 × 2, 5 + 6 × 2
      spells: [2, 15, ['hunters-mark']],
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(ranger, 'prepared').count, 20)).toBe(choices['ranger:prepared'].length);
  });
});
