import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest, type SheetSpell } from '../../../rules/derive';
import { valueAt } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, testGivenSpells, type CasterRow } from '../../testHelpers';
import { devotion, paladin } from './paladin';

const SUGGESTED = { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 };

/** A Dwarf Soldier Paladin with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Pella', speciesId: 'dwarf', classId: 'paladin', backgroundId: 'soldier', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const onSheet = (changes: Partial<Character>, key: string) => sheet(changes).features.find((f) => f.key === key);
const spellOf = (spells: SheetSpell[], id: string) => spells.find((s) => s.spell.id === id);
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);

/** The Paladin Features table, page 53, as printed: features, Channel Divinity, Prepared Spells, slots by spell level. */
const TABLE: CasterRow<number | null>[] = [
  [['Lay On Hands', 'Spellcasting', 'Weapon Mastery'], null, null, 2, [2]],
  [['Fighting Style', 'Paladin’s Smite'], null, null, 3, [2]],
  [['Channel Divinity', 'Paladin Subclass'], 2, null, 4, [3]],
  [['Ability Score Improvement'], 2, null, 5, [3]],
  [['Extra Attack', 'Faithful Steed'], 2, null, 6, [4, 2]],
  [['Aura of Protection'], 2, null, 6, [4, 2]],
  [[], 2, null, 7, [4, 3]],
  [['Ability Score Improvement (level 8)'], 2, null, 7, [4, 3]],
  [['Abjure Foes'], 2, null, 9, [4, 3, 2]],
  [['Aura of Courage'], 2, null, 9, [4, 3, 2]],
  [['Radiant Strikes'], 3, null, 10, [4, 3, 3]],
  [['Ability Score Improvement (level 12)'], 3, null, 10, [4, 3, 3]],
  [[], 3, null, 11, [4, 3, 3, 1]],
  [['Restoring Touch'], 3, null, 11, [4, 3, 3, 1]],
  [[], 3, null, 12, [4, 3, 3, 2]],
  [['Ability Score Improvement (level 16)'], 3, null, 12, [4, 3, 3, 2]],
  [[], 3, null, 14, [4, 3, 3, 3, 1]],
  [['Aura Expansion'], 3, null, 14, [4, 3, 3, 3, 1]],
  [['Epic Boon'], 3, null, 15, [4, 3, 3, 3, 2]],
  [[], 3, null, 15, [4, 3, 3, 3, 2]],
];

describe('Paladin', () => {
  test('core traits', () => {
    expect(paladin).toMatchObject({
      id: 'paladin', name: 'Paladin', hitDie: 10, fixedHp: 6, saves: ['wis', 'cha'],
      weapons: ['Simple weapons', 'Martial weapons'], armor: ['light', 'medium', 'heavy'], shields: true, tools: [],
      suggestedScores: SUGGESTED,
    });
  });

  test('chooses 2 of its skills, an equipment package and 2 kinds of weapon to master', () => {
    expect(choice(paladin, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(choice(paladin, 'skills').options.map((o) => o.id)).toEqual([
      'athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion',
    ]);
    const equipment = choice(paladin, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Chain Mail, Shield, Longsword, 6 Javelins, Holy Symbol, Priest’s Pack, 9 GP'],
      ['B', '150 GP'],
    ]);
    const mastery = choice(paladin, 'weapon-mastery');
    expect(mastery.count).toEqual({ 1: 2 });
    expect(mastery.options.map((o) => o.id)).toEqual(expect.arrayContaining(['longsword', 'javelin', 'halberd', 'flail', 'longbow']));
  });

  testCasterTable(paladin, (s) => s.features.find((f) => f.key === 'paladin:channel-divinity')?.tracker!.max ?? null, TABLE);

  test('casts with Charisma, from the Paladin list alone, with slots back on a Long Rest', () => {
    expect(sheet().castings).toMatchObject([{ key: 'paladin:spellcasting', ability: 'cha', restore: 'long', dc: 12, attack: 4 }]);
    const ids = offers({ level: 9 }, 'paladin:prepared').choice.options.map((o) => o.id);
    expect(levelsOf(ids)).toEqual([1, 2, 3]);
    for (const id of ids) expect(byId(library.spells, id).lists, id).toContain('paladin');
  });

  test('has 6 prepared spells of levels 1 and 2 at level 5', () => {
    const prepared = offers({ level: 5 }, 'paladin:prepared');
    expect(prepared.count).toBe(6);
    expect(levelsOf(prepared.choice.options.map((o) => o.id))).toEqual([1, 2]);
  });

  test('Lay On Hands heals 5 Hit Points a level, all back on a Long Rest alone', () => {
    const key = 'paladin:lay-on-hands';
    const pool = (c: Character) => derive(c, library).features.find((f) => f.key === key)!.tracker!;
    expect([1, 5, 20].map((level) => pool(character({ level })).max)).toEqual([5, 25, 100]);
    const spent = character({ level: 5, trackersUsed: { [key]: 17 } });
    expect(pool(spent).used).toBe(17);
    expect(pool(rest(spent, 'short', library)).used).toBe(17);
    expect(pool(rest(spent, 'long', library)).used).toBe(0);
  });

  test('gets one Channel Divinity back on a Short Rest, all on a Long Rest', () => {
    const key = 'paladin:channel-divinity';
    const spent = character({ level: 11, trackersUsed: { [key]: 3 } });
    const left = (kind: 'short' | 'long') => derive(rest(spent, kind, library), library).features.find((f) => f.key === key)!.tracker!.used;
    expect([left('short'), left('long')]).toEqual([2, 0]);
  });

  test('Hallow can be read from Divine Sense, as it isn’t on his list', () => {
    expect(feature(paladin, 'channel-divinity').spellsToRead).toEqual(['hallow']);
    expect(byId(library.spells, 'hallow').lists).not.toContain('paladin');
  });

  test('improves ability scores at levels 4, 8, 12 and 16, and is told of Boon of Truesight', () => {
    expect(feature(paladin, 'ability-score-improvement').text).toContain('at Paladin levels 8, 12, and 16.');
    expect(feature(paladin, 'epic-boon').text).toContain('Boon of Truesight is recommended.');
  });
});

describe('Paladin’s Smite and Faithful Steed', () => {
  test.each([
    ['divine-smite', 'Paladin’s Smite', 'paladins-smite', 2],
    ['find-steed', 'Faithful Steed', 'faithful-steed', 5],
  ])('%s is always prepared, and free once a Long Rest', (id, from, featureId, level) => {
    expect(spellOf(sheet({ level: level - 1 }).spells, id)).toBeUndefined();
    const free = `paladin:${featureId}/free-${id}`;
    const spent = character({ level, trackersUsed: { [free]: 1 } });
    const now = (c: Character) => spellOf(derive(c, library).spells, id);
    expect(now(spent)).toMatchObject({ from, always: true, ability: 'cha', free: { key: free, max: 1, used: 1 } });
    expect(now(rest(spent, 'short', library))).toMatchObject({ free: { used: 1 } });
    expect(now(rest(spent, 'long', library))).toMatchObject({ free: { used: 0 } });
  });

  test('a smite prepared at level 1 frees its place at level 2', () => {
    const choices = { 'paladin:prepared': ['divine-smite', 'heroism', 'bless', 'command'] };
    expect(offers({ level: 1, choices }, 'paladin:prepared').chosen).toEqual(['divine-smite', 'heroism']);
    expect(offers({ level: 2, choices }, 'paladin:prepared').chosen).toEqual(['heroism', 'bless', 'command']);
  });
});

describe('Fighting Style', () => {
  const cantrips = 'paladin:fighting-style/blessed-warrior/cantrips';
  const as = (style: string) => ({ 'paladin:fighting-style': [style] });

  test('offers the four styles, then Blessed Warrior', () => {
    expect(choice(paladin, 'fighting-style').options.map((o) => o.name)).toEqual([
      'Archery', 'Defense', 'Great Weapon Fighting', 'Two-Weapon Fighting', 'Blessed Warrior',
    ]);
    expect(sheet({ level: 1, choices: as('defense') }).choices.map((a) => a.key)).not.toContain('paladin:fighting-style');
  });

  test('Defense adds 1 to AC in armour', () => {
    const ac = (choices: Character['choices']) => sheet({ level: 2, armorId: 'chain-mail', choices }).ac;
    expect([ac({}), ac(as('defense'))]).toEqual([16, 17]);
  });

  test('Blessed Warrior asks for 2 Cleric cantrips, cast with Charisma', () => {
    expect(sheet({ level: 2, choices: as('defense') }).choices.map((a) => a.key)).not.toContain(cantrips);
    const { holes } = sheet({ level: 2, choices: as('blessed-warrior') });
    expect(holes).toContainEqual({ id: cantrips, label: 'Blessed Warrior cantrips', missing: 2, choiceKey: cantrips });
    const choices = { ...as('blessed-warrior'), [cantrips]: ['guidance', 'sacred-flame'] };
    const offered = offers({ level: 2, choices }, cantrips).choice.options.map((o) => o.id);
    expect(levelsOf(offered)).toEqual([0]);
    for (const id of offered) expect(byId(library.spells, id).lists, id).toContain('cleric');
    const known = sheet({ level: 2, choices }).spells.filter((s) => s.spell.level === 0);
    expect(known.map((s) => [s.spell.id, s.from, s.ability, s.dc])).toEqual([
      ['guidance', 'Blessed Warrior', 'cha', 12], ['sacred-flame', 'Blessed Warrior', 'cha', 12],
    ]);
  });
});

describe('Aura of Protection', () => {
  const saves = (level: number, cha: number) =>
    Object.values(sheet({ level, baseScores: { ...SUGGESTED, cha } }).abilities).map((a) => a.save!);
  const added = (cha: number) => saves(6, cha).map((save, i) => save - saves(5, cha)[i]!);

  test('raises all six saves by the Charisma modifier from level 6, by 1 at least', () => {
    expect(added(14)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(added(20)).toEqual([5, 5, 5, 5, 5, 5]);
    expect(added(10)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(added(6)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  test('says that they have it already, and when they don’t', () => {
    expect(sheet({ level: 6 }).features.find((f) => f.key === 'paladin:aura-of-protection')!.column).toEqual({
      name: 'Saving throws', value: 'Already in your saves. Leave it out while you are Incapacitated.',
    });
  });
});

describe('Oath of Devotion', () => {
  const ofDevotion = { 'paladin:subclass': ['devotion'] };

  test('gains its features at the right levels', () => {
    expect(devotion).toMatchObject({ id: 'devotion', name: 'Oath of Devotion', classId: 'paladin' });
    expect(devotion.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'oath-of-devotion-spells', 'Oath of Devotion Spells'],
      [3, 'sacred-weapon', 'Sacred Weapon'],
      [7, 'aura-of-devotion', 'Aura of Devotion'],
      [15, 'smite-of-protection', 'Smite of Protection'],
      [20, 'holy-nimbus', 'Holy Nimbus'],
    ]);
  });

  test('is introduced by its tagline, two paragraphs and the three tenets', () => {
    const [tagline, first, second, ...tenets] = devotion.description!.split('\n');
    expect(tagline).toBe('Uphold the Ideals of Justice and Order');
    expect(first).toMatch(/^The Oath of Devotion binds .* the same standards\.$/);
    expect(second).toMatch(/^Many who swear .* coats of arms\.$/);
    expect(tenets).toEqual([
      'These paladins share the following tenets:',
      '• Let your word be your promise.',
      '• Protect the weak and never fear to act.',
      '• Let your honorable deeds be an example.',
    ]);
  });

  testGivenSpells(devotion, {
    3: ['protection-from-evil-and-good', 'shield-of-faith'],
    5: ['aid', 'zone-of-truth'],
    9: ['beacon-of-hope', 'dispel-magic'],
    13: ['freedom-of-movement', 'guardian-of-faith'],
    17: ['commune', 'flame-strike'],
  });

  test('its text names the same spells, cast with Charisma', () => {
    const { text, effects } = feature(devotion, 'oath-of-devotion-spells');
    const [effect] = effects!;
    if (effect?.kind !== 'spells') throw new Error('gives no spells');
    for (const [level, ids] of Object.entries(effect.spells)) {
      expect(text).toContain(`Level ${level}: ${ids.map((id) => byId(library.spells, id).name).join(', ')}`);
    }
    const given = sheet({ level: 17, choices: ofDevotion }).spells.filter((s) => s.from === 'Oath of Devotion Spells');
    expect(given.map((s) => s.ability)).toEqual(Array(10).fill('cha'));
  });

  test('Holy Nimbus works once a Long Rest, and says what else brings it back', () => {
    expect(feature(devotion, 'holy-nimbus').tracker).toMatchObject({
      max: 1, shortRest: 0, longRest: 'all', note: 'Spending a level 5 spell slot restores it too.',
    });
  });
});

describe('Pella, a finished Dwarf Soldier of the Oath of Devotion', () => {
  // Every pick she makes by level 20, in the order she makes them. Lower levels use the first of them.
  const choices = {
    'common:languages': ['elvish', 'halfling'],
    'soldier:ability-scores': ['str', 'str', 'con'],
    'soldier:gaming-set': ['dice'],
    'soldier:equipment': ['a'],
    'paladin:skills': ['insight', 'persuasion'],
    'paladin:equipment': ['a'],
    'paladin:weapon-mastery': ['longsword', 'javelin'],
    'paladin:prepared': [
      'heroism', 'searing-smite', // 2 at level 1
      'bless', 'command', 'cure-wounds', 'lesser-restoration', // 6 at level 5
      'magic-weapon', 'warding-bond', 'revivify', 'remove-curse', // 10 at level 11
      'death-ward', 'banishment', 'raise-dead', 'geas', 'greater-restoration', // 15 at level 20
    ],
    'paladin:fighting-style': ['blessed-warrior'],
    'paladin:fighting-style/blessed-warrior/cantrips': ['guidance', 'sacred-flame'],
    'paladin:subclass': ['devotion'],
    'paladin:ability-score-improvement': ['cha', 'cha'],
    'paladin:ability-score-improvement-8': ['str', 'con'],
    'paladin:ability-score-improvement-12': ['cha', 'cha'],
    'paladin:ability-score-improvement-16': ['str', 'str'],
    'paladin:epic-boon': ['truesight'],
    'paladin:epic-boon/truesight/ability-score': ['con'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices, armorId: 'chain-mail', shield: true });
    const [casting] = s.castings;
    const uses = (key: string) => s.features.find((f) => f.key === key)?.tracker?.max;
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative, speed: s.speed,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      layOnHands: uses('paladin:lay-on-hands'), channel: uses('paladin:channel-divinity'),
      skills: Object.fromEntries(['athletics', 'persuasion', 'insight', 'religion'].map((id) => [id, byId(s.skills, id).bonus])),
      // Cantrips, those she prepared, and those always prepared.
      spells: [
        s.spells.filter((x) => x.spell.level === 0).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always).length,
        s.spells.filter((x) => x.always).length,
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Str 15 + 2 = 17 (+3), Con 13 + 1 = 14 (+2), Cha 14 (+2).
    expect(numbers(1)).toEqual({
      scores: [17, 10, 14, 8, 12, 14],
      saves: [3, 0, 2, -1, 3, 4], // Wis 1 + 2, Cha 2 + 2
      hp: 13, // 10 + 2, and 1 for Dwarven Toughness
      ac: 18, // chain mail 16, and 2 for the shield
      initiative: 0,
      speed: 30,
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      layOnHands: 5, channel: undefined,
      skills: { athletics: 5, persuasion: 4, insight: 3, religion: -1 }, // 3 + 2, 2 + 2, 1 + 2
      spells: [0, 2, 0],
    });
  });

  test('level 5', () => {
    // Proficiency +3. Cha 14 + 2 = 16 (+3).
    expect(numbers(5)).toEqual({
      scores: [17, 10, 14, 8, 12, 16],
      saves: [3, 0, 2, -1, 4, 6], // Wis 1 + 3, Cha 3 + 3
      hp: 49, // 13, then 4 × (6 + 2 + 1)
      ac: 18,
      initiative: 0,
      speed: 30,
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 2],
      layOnHands: 25, channel: 2,
      skills: { athletics: 6, persuasion: 6, insight: 4, religion: -1 },
      spells: [2, 6, 6], // the smite, the steed and 4 of the oath
    });
  });

  test('level 11', () => {
    // Proficiency +4. Str 17 + 1 = 18 (+4), Con 14 + 1 = 15 (+2). The aura adds 3 to every save.
    expect(numbers(11)).toEqual({
      scores: [18, 10, 15, 8, 12, 16],
      saves: [7, 3, 5, 2, 8, 10], // Str 4 + 3, Dex 0 + 3, Con 2 + 3, Int -1 + 3, Wis 1 + 4 + 3, Cha 3 + 4 + 3
      hp: 103, // 13, then 10 × (6 + 2 + 1)
      ac: 18,
      initiative: 0,
      speed: 30,
      dc: 15, attack: 7, // 8 + 4 + 3, and 4 + 3
      slots: [4, 3, 3],
      layOnHands: 55, channel: 3,
      skills: { athletics: 8, persuasion: 7, insight: 5, religion: -1 },
      spells: [2, 10, 8],
    });
  });

  test('level 20', () => {
    // Proficiency +6. Str 18 + 2 = 20 (+5), Con 15 + 1 = 16 (+3), Cha 16 + 2 = 18 (+4). The aura adds 4.
    expect(numbers(20)).toEqual({
      scores: [20, 10, 16, 8, 12, 18],
      saves: [9, 4, 7, 3, 11, 14], // Str 5 + 4, Dex 0 + 4, Con 3 + 4, Int -1 + 4, Wis 1 + 6 + 4, Cha 4 + 6 + 4
      hp: 204, // 10 + 3 + 1, then 19 × (6 + 3 + 1)
      ac: 18,
      initiative: 0,
      speed: 30,
      dc: 18, attack: 10, // 8 + 6 + 4, and 6 + 4
      slots: [4, 3, 3, 3, 2],
      layOnHands: 100, channel: 3,
      skills: { athletics: 11, persuasion: 10, insight: 7, religion: -1 },
      spells: [2, 15, 12],
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(paladin, 'prepared').count, 20)).toBe(choices['paladin:prepared'].length);
  });

  test('has as many prepared spells as the table says at every level', () => {
    expect(steps((level) => numbers(level).spells[1])).toEqual([
      [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [7, 7], [9, 9], [11, 10], [13, 11], [15, 12], [17, 14], [19, 15],
    ]);
  });
});
