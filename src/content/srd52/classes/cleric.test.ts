import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { valueAt } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, testGivenSpells, type CasterRow } from '../../testHelpers';
import { cleric, life } from './cleric';

const SUGGESTED = { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 };

/** A Dwarf Soldier Cleric with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Cora', speciesId: 'dwarf', classId: 'cleric', backgroundId: 'soldier', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const onSheet = (changes: Partial<Character>, key: string) => sheet(changes).features.find((f) => f.key === key);
const channelDivinity = (changes: Partial<Character>) => onSheet(changes, 'cleric:channel-divinity');
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);

/** The Cleric Features table, page 36, as printed: features, Channel Divinity, Cantrips, Prepared Spells, slots by spell level. */
const TABLE: CasterRow<number | null>[] = [
  [['Spellcasting', 'Divine Order'], null, 3, 4, [2]],
  [['Channel Divinity'], 2, 3, 5, [3]],
  [['Cleric Subclass'], 2, 3, 6, [4, 2]],
  [['Ability Score Improvement'], 2, 4, 7, [4, 3]],
  [['Sear Undead'], 2, 4, 9, [4, 3, 2]],
  [[], 3, 4, 10, [4, 3, 3]],
  [['Blessed Strikes'], 3, 4, 11, [4, 3, 3, 1]],
  [['Ability Score Improvement (level 8)'], 3, 4, 12, [4, 3, 3, 2]],
  [[], 3, 4, 14, [4, 3, 3, 3, 1]],
  [['Divine Intervention'], 3, 5, 15, [4, 3, 3, 3, 2]],
  [[], 3, 5, 16, [4, 3, 3, 3, 2, 1]],
  [['Ability Score Improvement (level 12)'], 3, 5, 16, [4, 3, 3, 3, 2, 1]],
  [[], 3, 5, 17, [4, 3, 3, 3, 2, 1, 1]],
  [['Improved Blessed Strikes'], 3, 5, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], 3, 5, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [['Ability Score Improvement (level 16)'], 3, 5, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [[], 3, 5, 19, [4, 3, 3, 3, 2, 1, 1, 1, 1]],
  [[], 4, 5, 20, [4, 3, 3, 3, 3, 1, 1, 1, 1]],
  [['Epic Boon'], 4, 5, 21, [4, 3, 3, 3, 3, 2, 1, 1, 1]],
  [['Greater Divine Intervention'], 4, 5, 22, [4, 3, 3, 3, 3, 2, 2, 1, 1]],
];

describe('Cleric', () => {
  test('core traits', () => {
    expect(cleric).toMatchObject({
      id: 'cleric', name: 'Cleric', hitDie: 8, fixedHp: 5, saves: ['wis', 'cha'],
      weapons: ['Simple weapons'], armor: ['light', 'medium'], shields: true, tools: [], suggestedScores: SUGGESTED,
    });
  });

  test('chooses 2 of its skills and an equipment package', () => {
    expect(choice(cleric, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(choice(cleric, 'skills').options.map((o) => o.id)).toEqual(['history', 'insight', 'medicine', 'persuasion', 'religion']);
    const equipment = choice(cleric, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Chain Shirt, Shield, Mace, Holy Symbol, Priest’s Pack, 7 GP'],
      ['B', '110 GP'],
    ]);
  });

  testCasterTable(cleric, (s) => s.features.find((f) => f.key === 'cleric:channel-divinity')?.tracker!.max ?? null, TABLE);

  test('casts with Wisdom, from the Cleric list alone, with slots back on a Long Rest', () => {
    expect(sheet().castings).toMatchObject([{ key: 'cleric:spellcasting', ability: 'wis', restore: 'long', dc: 12, attack: 4 }]);
    const ids = (key: string) => offers({ level: 5 }, key).choice.options.map((o) => o.id);
    expect(levelsOf(ids('cleric:cantrips'))).toEqual([0]);
    expect(levelsOf(ids('cleric:prepared'))).toEqual([1, 2, 3]);
    for (const id of [...ids('cleric:cantrips'), ...ids('cleric:prepared')]) {
      expect(byId(library.spells, id).lists, id).toContain('cleric');
    }
  });

  test('gets one Channel Divinity back on a Short Rest, all on a Long Rest, and Divine Spark grows', () => {
    const left = (kind: 'short' | 'long') => {
      const spent = character({ level: 6, trackersUsed: { 'cleric:channel-divinity': 3, 'cleric:spellcasting/slots-1': 2 } });
      const rested = derive(rest(spent, kind, library), library);
      return [rested.features.find((f) => f.key === 'cleric:channel-divinity')!.tracker!.used, rested.castings[0]!.slots[0]!.used];
    };
    expect(left('short')).toEqual([2, 2]);
    expect(left('long')).toEqual([0, 0]);
    expect(steps((level) => channelDivinity({ level })?.column?.value)).toEqual([
      [1, undefined], [2, '1d8'], [7, '2d8'], [13, '3d8'], [18, '4d8'],
    ]);
  });

  test('improves ability scores at levels 4, 8, 12 and 16', () => {
    expect(feature(cleric, 'ability-score-improvement').text).toContain('at Cleric levels 8, 12, and 16.');
  });

  test('Boon of Fate is recommended', () => {
    expect(feature(cleric, 'epic-boon').text).toContain('Boon of Fate is recommended.');
  });
});

describe('Divine Order', () => {
  const cantrip = 'cleric:divine-order/thaumaturge/cantrip';
  const as = (...order: string[]) => ({ 'cleric:divine-order': order });

  test('Protector trains with Martial weapons and Heavy armor', () => {
    const { proficiencies, trained, choices } = sheet({ choices: as('protector') });
    expect(proficiencies.weapons).toEqual(['Simple weapons', 'Martial weapons']);
    expect(trained).toEqual({ armor: ['light', 'medium', 'heavy'], shields: true });
    expect(choices.map((a) => a.key)).not.toContain(cantrip);
  });

  test('Thaumaturge knows one more cantrip, which can’t be one of the first three', () => {
    const choices = { ...as('thaumaturge'), 'cleric:cantrips': ['guidance', 'light', 'mending'], [cantrip]: ['sacred-flame'] };
    const { holes, spells, trained } = sheet({ choices: { ...choices, [cantrip]: [] } });
    expect(holes).toContainEqual({ id: cantrip, label: 'Thaumaturge cantrip', missing: 1, choiceKey: cantrip });
    expect(spells).toHaveLength(3);
    expect(trained.armor).toEqual(['light', 'medium']);
    const offered = offers({ choices }, cantrip);
    expect(offered.unavailable).toEqual(['guidance', 'light', 'mending']);
    expect(levelsOf(offered.choice.options.map((o) => o.id))).toEqual([0]);
    expect(offers({ choices }, 'cleric:cantrips').count).toBe(3);
    expect(sheet({ choices }).spells.map((s) => [s.spell.id, s.ability, s.dc])).toEqual([
      ['guidance', 'wis', 12], ['light', 'wis', 12], ['mending', 'wis', 12], ['sacred-flame', 'wis', 12],
    ]);
  });

  test('Thaumaturge adds the Wisdom modifier, at least 1, to Arcana and Religion alone', () => {
    // Intelligence 10, so the bonus of an untrained skill is what is added.
    const added = (wis: number, id: string) =>
      byId(sheet({ baseScores: { ...SUGGESTED, wis }, choices: as('thaumaturge') }).skills, id).bonus;
    expect([6, 10, 12, 15, 18].map((wis) => added(wis, 'arcana'))).toEqual([1, 1, 1, 2, 4]);
    expect([6, 18].map((wis) => added(wis, 'religion'))).toEqual([1, 4]);
    expect(['history', 'investigation', 'nature'].map((id) => added(18, id))).toEqual([0, 0, 0]);
  });
});

describe('Blessed Strikes and Divine Intervention', () => {
  test('Blessed Strikes is a pick of one at level 7, which stays at level 14', () => {
    const picks = { 'cleric:blessed-strikes': ['divine-strike'] };
    expect(choice(cleric, 'blessed-strikes').options.map((o) => o.name)).toEqual(['Divine Strike', 'Potent Spellcasting']);
    expect(onSheet({ level: 6, choices: picks }, 'cleric:blessed-strikes')).toBeUndefined();
    expect(offers({ level: 7, choices: picks }, 'cleric:blessed-strikes').count).toBe(1);
    expect(onSheet({ level: 14, choices: picks }, 'cleric:blessed-strikes')!.picks.map((o) => o.name)).toEqual(['Divine Strike']);
  });

  test('Divine Intervention works once a Long Rest', () => {
    expect(feature(cleric, 'divine-intervention').tracker).toMatchObject({ max: 1, shortRest: 0, longRest: 'all' });
  });

  test('Wish can be read from it, and the counter says what it means', () => {
    const { spellsToRead, tracker } = feature(cleric, 'greater-divine-intervention');
    expect(spellsToRead).toEqual(['wish']);
    expect(tracker!.note).toBe("Divine Intervention isn't back until this is 0.");
    expect(sheet({ level: 20 }).spells).toEqual([]);
  });

  test('after Wish, the Long Rests he rolled are counted down one at a time', () => {
    const key = 'cleric:greater-divine-intervention';
    const waiting = character({ level: 20, trackersUsed: { [key]: 5 } });
    const used = (c: Character) => derive(c, library).features.find((f) => f.key === key)!.tracker!.used;
    expect(used(waiting)).toBe(5);
    expect(used(rest(waiting, 'short', library))).toBe(5);
    const next = rest(waiting, 'long', library);
    expect(used(next)).toBe(4);
    expect(used(rest(next, 'long', library))).toBe(3);
  });
});

describe('Life Domain', () => {
  const ofLife = { 'cleric:subclass': ['life'] };
  const given = (level: number) => sheet({ level, choices: ofLife }).spells;

  test('gains its features at the right levels', () => {
    expect(life).toMatchObject({ id: 'life', name: 'Life Domain', classId: 'cleric' });
    expect(life.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'disciple-of-life', 'Disciple of Life'],
      [3, 'life-domain-spells', 'Life Domain Spells'],
      [3, 'preserve-life', 'Preserve Life'],
      [6, 'blessed-healer', 'Blessed Healer'],
      [17, 'supreme-healing', 'Supreme Healing'],
    ]);
  });

  test('is introduced by its tagline and both paragraphs', () => {
    const [tagline, first, second, ...more] = life.description!.split('\n');
    expect(tagline).toBe('Soothe the Hurts of the World');
    expect(first).toMatch(/^The Life Domain focuses .* many hurts\.$/);
    expect(second).toMatch(/^Existence itself .* the magic of this domain\.$/);
    expect(more).toEqual([]);
  });

  testGivenSpells(life, {
    3: ['aid', 'bless', 'cure-wounds', 'lesser-restoration'],
    5: ['mass-healing-word', 'revivify'],
    7: ['aura-of-life', 'death-ward'],
    9: ['greater-restoration', 'mass-cure-wounds'],
  });

  test('its spells are cast with Wisdom', () => {
    expect(given(9)).toHaveLength(10);
    for (const s of given(9)) expect(s).toMatchObject({ from: 'Life Domain Spells', always: true, ability: 'wis' });
  });

  test('its text names the same spells', () => {
    const { text, effects } = feature(life, 'life-domain-spells');
    const [effect] = effects!;
    if (effect?.kind !== 'spells') throw new Error('gives no spells');
    for (const [level, ids] of Object.entries(effect.spells)) {
      expect(text).toContain(`Level ${level}: ${ids.map((id) => byId(library.spells, id).name).join(', ')}`);
    }
  });

  test('a spell he had prepared frees its place once the domain gives it', () => {
    const prepared = ['bless', 'bane', 'command', 'sanctuary', 'guiding-bolt', 'healing-word'];
    const at = (level: number) => offers({ level, choices: { ...ofLife, 'cleric:prepared': prepared } }, 'cleric:prepared');
    expect(at(2).chosen).toEqual(prepared.slice(0, 5));
    expect(at(3).chosen).toEqual(prepared.slice(1));
    expect(at(3).count).toBe(6);
  });
});

describe('Cora, a finished Dwarf Soldier of the Life Domain', () => {
  // Every pick she makes by level 20, in the order she makes them. Lower levels use the first of them.
  const choices = {
    'common:languages': ['elvish', 'halfling'],
    'soldier:ability-scores': ['con', 'con', 'str'],
    'soldier:gaming-set': ['dice'],
    'soldier:equipment': ['a'],
    'cleric:skills': ['medicine', 'religion'],
    'cleric:equipment': ['a'],
    'cleric:cantrips': ['guidance', 'sacred-flame', 'thaumaturgy', 'light', 'mending'],
    'cleric:divine-order': ['thaumaturge'],
    'cleric:divine-order/thaumaturge/cantrip': ['spare-the-dying'],
    'cleric:prepared': [
      'guiding-bolt', 'healing-word', 'sanctuary', 'shield-of-faith', // 4 at level 1
      'command', 'hold-person', 'silence', 'spirit-guardians', 'dispel-magic', // 9 at level 5
      'sending', 'banishment', 'guardian-of-faith', 'flame-strike', 'scrying', 'raise-dead', 'heal', // 16 at level 11
      'resurrection', 'holy-aura', 'mass-heal', 'gate', 'true-resurrection', 'fire-storm', // 22 at level 20
    ],
    'cleric:subclass': ['life'],
    'cleric:blessed-strikes': ['potent-spellcasting'],
    'cleric:ability-score-improvement': ['wis', 'wis'],
    'cleric:ability-score-improvement-8': ['wis', 'con'],
    'cleric:ability-score-improvement-12': ['wis', 'wis'],
    'cleric:ability-score-improvement-16': ['str', 'con'],
    'cleric:epic-boon': ['fate'],
    'cleric:epic-boon/fate/ability-score': ['wis'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices, armorId: 'chain-shirt', shield: true });
    const [casting] = s.castings;
    const channel = channelDivinity({ level, choices });
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      channel: [channel?.tracker?.max, channel?.column?.value],
      skills: Object.fromEntries(
        ['medicine', 'religion', 'arcana', 'athletics', 'intimidation', 'history'].map((id) => [id, byId(s.skills, id).bonus]),
      ),
      // Cantrips, those she prepared, and those always prepared.
      spells: [
        s.spells.filter((x) => x.spell.level === 0).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always).length,
        s.spells.filter((x) => x.always).length,
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Str 14 + 1 = 15 (+2), Con 13 + 2 = 15 (+2), Wis 15 (+2).
    expect(numbers(1)).toEqual({
      scores: [15, 8, 15, 10, 15, 12],
      saves: [2, -1, 2, 0, 4, 3], // Wis 2 + 2, Cha 1 + 2
      hp: 11, // 8 + 2, and 1 for Dwarven Toughness
      ac: 14, // chain shirt 13 - 1, and 2 for the shield
      initiative: -1,
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      channel: [undefined, undefined],
      skills: {
        medicine: 4, // 2 + 2
        religion: 4, arcana: 2, // Thaumaturge: 0 + 2 + 2, and 0 + 2
        athletics: 4, intimidation: 3, // from the Soldier: 2 + 2 and 1 + 2
        history: 0,
      },
      spells: [4, 4, 0],
    });
  });

  test('level 5', () => {
    // Proficiency +3. Wis 15 + 2 = 17 (+3).
    expect(numbers(5)).toEqual({
      scores: [15, 8, 15, 10, 17, 12],
      saves: [2, -1, 2, 0, 6, 4], // Wis 3 + 3, Cha 1 + 3
      hp: 43, // 11, then 4 × (5 + 2 + 1)
      ac: 14,
      initiative: -1,
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 3, 2],
      channel: [2, '1d8'],
      skills: {
        medicine: 6, // 3 + 3
        religion: 6, arcana: 3, // Thaumaturge: 0 + 3 + 3, and 0 + 3
        athletics: 5, intimidation: 4, // 2 + 3 and 1 + 3
        history: 0,
      },
      spells: [5, 9, 6],
    });
  });

  test('level 11', () => {
    // Proficiency +4. Wis 17 + 1 = 18 (+4), Con 15 + 1 = 16 (+3).
    expect(numbers(11)).toEqual({
      scores: [15, 8, 16, 10, 18, 12],
      saves: [2, -1, 3, 0, 8, 5], // Wis 4 + 4, Cha 1 + 4
      hp: 102, // 8 + 3 + 1, then 10 × (5 + 3 + 1)
      ac: 14,
      initiative: -1,
      dc: 16, attack: 8, // 8 + 4 + 4, and 4 + 4
      slots: [4, 3, 3, 3, 2, 1],
      channel: [3, '2d8'],
      skills: {
        medicine: 8, // 4 + 4
        religion: 8, arcana: 4, // Thaumaturge: 0 + 4 + 4, and 0 + 4
        athletics: 6, intimidation: 5, // 2 + 4 and 1 + 4
        history: 0,
      },
      spells: [6, 16, 10],
    });
  });

  test('level 20', () => {
    // Proficiency +6. Wis 18 + 2 = 20, and 21 (+5) with the boon. Str 15 + 1 = 16 (+3), Con 16 + 1 = 17 (+3).
    expect(numbers(20)).toEqual({
      scores: [16, 8, 17, 10, 21, 12],
      saves: [3, -1, 3, 0, 11, 7], // Wis 5 + 6, Cha 1 + 6
      hp: 183, // 8 + 3 + 1, then 19 × (5 + 3 + 1)
      ac: 14,
      initiative: -1,
      dc: 19, attack: 11, // 8 + 6 + 5, and 6 + 5
      slots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
      channel: [4, '4d8'],
      skills: {
        medicine: 11, // 5 + 6
        religion: 11, arcana: 5, // Thaumaturge: 0 + 6 + 5, and 0 + 5
        athletics: 9, intimidation: 7, // 3 + 6 and 1 + 6
        history: 0,
      },
      spells: [6, 22, 10],
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(cleric, 'prepared').count, 20)).toBe(choices['cleric:prepared'].length);
  });
});
