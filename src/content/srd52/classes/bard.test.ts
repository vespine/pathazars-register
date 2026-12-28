import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { stepAt, valueAt } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps } from '../../testHelpers';
import { skills } from '../shared/skills';
import { musicalInstruments } from '../shared/tools';
import { bard, lore } from './bard';
import { rogue } from './rogue';

const SUGGESTED = { str: 8, dex: 14, con: 12, int: 13, wis: 10, cha: 15 };

/** A Dragonborn Criminal Bard with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Bram', speciesId: 'dragonborn', classId: 'bard', backgroundId: 'criminal', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const inspiration = (changes: Partial<Character> = {}) =>
  sheet(changes).features.find((f) => f.key === 'bard:bardic-inspiration')!;
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);
const listsOf = (ids: string[]) => ids.map((id) => byId(library.spells, id).lists);

/** The Bard Features table, page 31, as printed: features, Bardic Die, Cantrips, Prepared Spells, slots by spell level. */
const TABLE: [string[], string, number, number, number[]][] = [
  [['Bardic Inspiration', 'Spellcasting'], 'D6', 2, 4, [2]],
  [['Expertise', 'Jack of All Trades'], 'D6', 2, 5, [3]],
  [['Bard Subclass'], 'D6', 2, 6, [4, 2]],
  [['Ability Score Improvement'], 'D6', 3, 7, [4, 3]],
  [['Font of Inspiration'], 'D8', 3, 9, [4, 3, 2]],
  [[], 'D8', 3, 10, [4, 3, 3]],
  [['Countercharm'], 'D8', 3, 11, [4, 3, 3, 1]],
  [['Ability Score Improvement (level 8)'], 'D8', 3, 12, [4, 3, 3, 2]],
  // Its second Expertise is in the first one.
  [[], 'D8', 3, 14, [4, 3, 3, 3, 1]],
  [['Magical Secrets'], 'D10', 4, 15, [4, 3, 3, 3, 2]],
  [[], 'D10', 4, 16, [4, 3, 3, 3, 2, 1]],
  [['Ability Score Improvement (level 12)'], 'D10', 4, 16, [4, 3, 3, 3, 2, 1]],
  [[], 'D10', 4, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], 'D10', 4, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], 'D12', 4, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [['Ability Score Improvement (level 16)'], 'D12', 4, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [[], 'D12', 4, 19, [4, 3, 3, 3, 2, 1, 1, 1, 1]],
  [['Superior Inspiration'], 'D12', 4, 20, [4, 3, 3, 3, 3, 1, 1, 1, 1]],
  [['Epic Boon'], 'D12', 4, 21, [4, 3, 3, 3, 3, 2, 1, 1, 1]],
  [['Words of Creation'], 'D12', 4, 22, [4, 3, 3, 3, 3, 2, 2, 1, 1]],
];

describe('Bard', () => {
  test('core traits', () => {
    expect(bard).toMatchObject({
      id: 'bard', name: 'Bard', hitDie: 8, fixedHp: 5, saves: ['dex', 'cha'],
      weapons: ['Simple weapons'], armor: ['light'], shields: false, tools: [], suggestedScores: SUGGESTED,
    });
  });

  test('chooses any 3 skills, 3 Musical Instruments and an equipment package', () => {
    expect(choice(bard, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 3 } });
    expect(choice(bard, 'skills').options.map((o) => o.id)).toEqual(skills.map((s) => s.id));
    expect(choice(bard, 'tools')).toMatchObject({ kind: 'tool', count: { 1: 3 }, options: musicalInstruments });
    const equipment = choice(bard, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Leather Armor, 2 Daggers, Musical Instrument of your choice, Entertainer’s Pack, 19 GP'],
      ['B', '90 GP'],
    ]);
  });

  test.each(TABLE.map((row, i) => [i + 1, ...row] as const))(
    'has row %i of the features table', (level, features, die, cantrips, prepared, slots) => {
      expect(bard.features.filter((f) => f.level === level).map((f) => f.name)).toEqual(features);
      const { castings } = sheet({ level });
      expect(inspiration({ level }).column).toEqual({ name: 'Bardic Die', value: die });
      expect(offers({ level }, 'bard:cantrips').count).toBe(cantrips);
      expect(offers({ level }, 'bard:prepared').count).toBe(prepared);
      expect(castings).toHaveLength(1);
      expect(castings[0]!.slots.map((s) => [s.level, s.max])).toEqual(slots.map((max, i) => [i + 1, max]));
    },
  );

  test('starts with 2 cantrips, 4 prepared spells of level 1 and 2 slots', () => {
    const { castings, holes } = sheet();
    expect(castings).toMatchObject([{ key: 'bard:spellcasting', ability: 'cha', restore: 'long' }]);
    expect(castings[0]!.slots).toMatchObject([{ level: 1, max: 2 }]);
    expect(holes).toEqual(expect.arrayContaining([
      { id: 'bard:cantrips', label: 'Bard cantrips', missing: 2, choiceKey: 'bard:cantrips' },
      { id: 'bard:prepared', label: 'Prepared Bard spells', missing: 4, choiceKey: 'bard:prepared' },
    ]));
    const ids = (key: string) => offers({}, key).choice.options.map((o) => o.id);
    expect(levelsOf(ids('bard:cantrips'))).toEqual([0]);
    expect(levelsOf(ids('bard:prepared'))).toEqual([1]);
    for (const lists of listsOf([...ids('bard:cantrips'), ...ids('bard:prepared')])) expect(lists).toContain('bard');
  });

  test('prepares 6 spells of levels 1 and 2 at level 3', () => {
    const { count, choice: { options } } = offers({ level: 3 }, 'bard:prepared');
    expect(count).toBe(6);
    expect(levelsOf(options.map((o) => o.id))).toEqual([1, 2]);
  });

  test('has Bardic Inspiration as often as its Charisma modifier, at least once', () => {
    const uses = (cha: number) => inspiration({ baseScores: { ...SUGGESTED, cha } }).tracker!.max;
    expect([8, 10, 12, 15, 20].map(uses)).toEqual([1, 1, 1, 2, 5]);
  });

  test('gets Bardic Inspiration back on a Short Rest from level 5, and its die grows', () => {
    const left = (level: number, kind: 'short' | 'long') => {
      const spent = character({ level, trackersUsed: { 'bard:bardic-inspiration': 2, 'bard:spellcasting/slots-1': 2 } });
      const rested = derive(rest(spent, kind, library), library);
      return [
        rested.features.find((f) => f.key === 'bard:bardic-inspiration')!.tracker!.used,
        rested.castings[0]!.slots[0]!.used,
      ];
    };
    expect(left(4, 'short')).toEqual([2, 2]);
    expect(left(5, 'short')).toEqual([0, 2]);
    expect(left(4, 'long')).toEqual([0, 0]);
    expect(steps((level) => inspiration({ level }).column!.value)).toEqual([[1, 'D6'], [5, 'D8'], [10, 'D10'], [15, 'D12']]);
  });

  test('Jack of All Trades adds half the Proficiency Bonus to other skills from level 2', () => {
    // Medicine follows Wisdom 10, so its bonus is what is added.
    const medicine = (level: number) => byId(sheet({ level }).skills, 'medicine').bonus;
    expect(steps(medicine)).toEqual([[1, 0], [2, 1], [9, 2], [17, 3]]);
  });

  test('has Expertise in 2 skills from level 2 and 4 from level 9', () => {
    expect(steps((level) => sheet({ level }).choices.find((a) => a.key === 'bard:expertise')?.count)).toEqual([
      [1, undefined], [2, 2], [9, 4],
    ]);
  });

  test('Magical Secrets opens the Cleric, Druid and Wizard lists at level 10, but not for cantrips', () => {
    const { spells } = choice(bard, 'prepared');
    expect(steps((level) => stepAt(spells!.lists, level)!.join(' '))).toEqual([[1, 'bard'], [10, 'bard cleric druid wizard']]);
    const offered = (level: number, key: string) => offers({ level }, key).choice.options.map((o) => o.id);
    // Of the Wizard, the Cleric and the Druid alone.
    const theirs = ['fireball', 'guiding-bolt', 'entangle'];
    expect(offered(9, 'bard:prepared').filter((id) => theirs.includes(id))).toEqual([]);
    expect(offered(10, 'bard:prepared')).toEqual(expect.arrayContaining(theirs));
    expect(offered(20, 'bard:cantrips')).toHaveLength(10);
  });

  test('Words of Creation gives both Power Words at level 20, beside the 22 prepared spells', () => {
    const given = (level: number) => sheet({ level }).spells.map((s) => [s.spell.id, s.from, s.always, s.ability]);
    expect(given(19)).toEqual([]);
    expect(given(20)).toEqual([
      ['power-word-heal', 'Words of Creation', true, 'cha'],
      ['power-word-kill', 'Words of Creation', true, 'cha'],
    ]);
    expect(offers({ level: 20 }, 'bard:prepared').unavailable).toEqual(['power-word-heal', 'power-word-kill']);
  });

  test('may take the Boon of Spell Recall, as it has spellcasting', () => {
    const boon = byId(choice(bard, 'epic-boon').options, 'spell-recall');
    expect(boon.name).toBe('Boon of Spell Recall');
    expect(feature(bard, 'epic-boon').text).toContain('Boon of Spell Recall is recommended.');
    expect(choice(rogue, 'epic-boon').options.map((o) => o.id)).not.toContain('spell-recall');
  });

  test('improves ability scores at levels 4, 8, 12 and 16', () => {
    expect(feature(bard, 'ability-score-improvement').text).toContain('at Bard levels 8, 12, and 16.');
    for (const id of ['ability-score-improvement', ...[8, 12, 16].map((l) => `ability-score-improvement-${l}`)]) {
      expect(choice(bard, id)).toMatchObject({ kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2 });
    }
  });
});

describe('College of Lore', () => {
  const ofLore = { 'bard:subclass': ['lore'] };

  test('gains its features at the right levels', () => {
    expect(lore).toMatchObject({ id: 'lore', name: 'College of Lore', classId: 'bard' });
    expect(lore.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'bonus-proficiencies', 'Bonus Proficiencies'],
      [3, 'cutting-words', 'Cutting Words'],
      [6, 'magical-discoveries', 'Magical Discoveries'],
      [14, 'peerless-skill', 'Peerless Skill'],
    ]);
  });

  test('chooses 3 more skills of any kind', () => {
    expect(choice(lore, 'bonus-proficiencies')).toMatchObject({ kind: 'skill', count: { 1: 3 } });
    expect(choice(lore, 'bonus-proficiencies').options).toHaveLength(18);
  });

  test('Magical Discoveries gives 2 spells that are always prepared, from the other lists, up to its slots', () => {
    const picks = { ...ofLore, 'lore:magical-discoveries': ['guidance', 'counterspell'] };
    expect(sheet({ level: 5, choices: picks }).choices.map((a) => a.key)).not.toContain('lore:magical-discoveries');
    const { count, choice: { options } } = offers({ level: 6, choices: picks }, 'lore:magical-discoveries');
    expect(count).toBe(2);
    expect(levelsOf(options.map((o) => o.id))).toEqual([0, 1, 2, 3]);
    for (const lists of listsOf(options.map((o) => o.id))) {
      expect(lists.some((l) => ['cleric', 'druid', 'wizard'].includes(l))).toBe(true);
    }
    // With the Bard's Charisma: 8 + 3 + 2.
    expect(sheet({ level: 6, choices: picks }).spells.map((s) => [s.spell.id, s.from, s.always, s.ability, s.dc])).toEqual([
      ['guidance', 'Magical Discoveries', true, 'cha', 13],
      ['counterspell', 'Magical Discoveries', true, 'cha', 13],
    ]);
  });
});

describe('Bram, a finished Dragonborn Criminal of the College of Lore', () => {
  // Every pick he makes by level 20, in the order he makes them. Lower levels use the first of them.
  const choices = {
    'dragonborn:draconic-ancestry': ['brass'],
    'common:languages': ['elvish', 'halfling'],
    'criminal:ability-scores': ['dex', 'dex', 'con'],
    'criminal:equipment': ['a'],
    'bard:skills': ['deception', 'performance', 'persuasion'],
    'bard:tools': ['lute', 'drum', 'shawm'],
    'bard:equipment': ['a'],
    'bard:cantrips': ['dancing-lights', 'vicious-mockery', 'message', 'mage-hand'],
    'bard:prepared': [
      'charm-person', 'color-spray', 'dissonant-whispers', 'healing-word', // 4 at level 1
      'faerie-fire', 'invisibility', 'suggestion', 'fear', 'hypnotic-pattern', // 9 at level 5
      'slow', 'dimension-door', 'polymorph', 'greater-restoration', 'hold-monster', 'fireball', 'spirit-guardians', // 16 at level 11
      'teleport', 'mind-blank', 'foresight', 'wish', 'heal', 'entangle', // 22 at level 20
    ],
    'bard:expertise': ['performance', 'persuasion', 'deception', 'stealth'],
    'bard:subclass': ['lore'],
    'lore:bonus-proficiencies': ['arcana', 'insight', 'perception'],
    'lore:magical-discoveries': ['guidance', 'counterspell'],
    'bard:ability-score-improvement': ['cha', 'cha'],
    'bard:ability-score-improvement-8': ['cha', 'con'],
    'bard:ability-score-improvement-12': ['cha', 'cha'],
    'bard:ability-score-improvement-16': ['dex', 'dex'],
    'bard:epic-boon': ['spell-recall'],
    'bard:epic-boon/spell-recall/ability-score': ['cha'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices, armorId: 'leather' });
    const [casting] = s.castings;
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      inspiration: [inspiration({ level, choices }).tracker!.max, inspiration({ level, choices }).column!.value],
      skills: Object.fromEntries(
        ['performance', 'deception', 'stealth', 'sleight-of-hand', 'arcana', 'perception', 'athletics', 'acrobatics', 'history']
          .map((id) => [id, byId(s.skills, id).bonus]),
      ),
      // Cantrips, those he prepared, and those always prepared.
      spells: [
        s.spells.filter((x) => x.spell.level === 0 && !x.always).length,
        s.spells.filter((x) => x.spell.level > 0 && !x.always).length,
        s.spells.filter((x) => x.always).map((x) => x.spell.id),
      ],
    };
  };

  test('level 1', () => {
    // Proficiency +2. Dex 14 + 2 = 16 (+3), Con 12 + 1 = 13 (+1), Cha 15 (+2).
    expect(numbers(1)).toEqual({
      scores: [8, 16, 13, 13, 10, 15],
      saves: [-1, 5, 1, 1, 0, 4], // Dex 3 + 2, Cha 2 + 2
      hp: 9, // 8 + 1
      ac: 14, // leather 11 + 3
      initiative: 5, // 3, and 2 for Alert
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      inspiration: [2, 'D6'],
      skills: {
        performance: 4, deception: 4, // Cha 2 + 2
        stealth: 5, 'sleight-of-hand': 5, // Dex 3 + 2
        arcana: 1, perception: 0, athletics: -1, acrobatics: 3, history: 1, // the modifiers alone
      },
      spells: [2, 4, []],
    });
  });

  test('level 5', () => {
    // Proficiency +3, so Jack of All Trades +1. Cha 15 + 2 = 17 (+3).
    expect(numbers(5)).toEqual({
      scores: [8, 16, 13, 13, 10, 17],
      saves: [-1, 6, 1, 1, 0, 6], // Dex 3 + 3, Cha 3 + 3
      hp: 33, // 8 + 1, then 4 × (5 + 1)
      ac: 14,
      initiative: 6, // 3 + 3
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 3, 2],
      inspiration: [3, 'D8'],
      skills: {
        performance: 9, // Expertise: 3 + 3 × 2
        deception: 6, stealth: 6, 'sleight-of-hand': 6, // 3 + 3
        arcana: 4, perception: 3, // from the College: 1 + 3 and 0 + 3
        athletics: 0, acrobatics: 4, history: 2, // Jack of All Trades: -1 + 1, 3 + 1, 1 + 1
      },
      spells: [3, 9, []],
    });
  });

  test('level 11', () => {
    // Proficiency +4, so Jack of All Trades +2. Cha 17 + 1 = 18 (+4), Con 13 + 1 = 14 (+2).
    expect(numbers(11)).toEqual({
      scores: [8, 16, 14, 13, 10, 18],
      saves: [-1, 7, 2, 1, 0, 8], // Dex 3 + 4, Cha 4 + 4
      hp: 80, // 8 + 2, then 10 × (5 + 2)
      ac: 14,
      initiative: 7, // 3 + 4
      dc: 16, attack: 8, // 8 + 4 + 4, and 4 + 4
      slots: [4, 3, 3, 3, 2, 1],
      inspiration: [4, 'D10'],
      skills: {
        performance: 12, deception: 12, // Expertise: 4 + 4 × 2
        stealth: 11, // Expertise: 3 + 4 × 2
        'sleight-of-hand': 7, // 3 + 4
        arcana: 5, perception: 4, // 1 + 4 and 0 + 4
        athletics: 1, acrobatics: 5, history: 3, // Jack of All Trades: -1 + 2, 3 + 2, 1 + 2
      },
      spells: [4, 16, ['guidance', 'counterspell']],
    });
  });

  test('level 20', () => {
    // Proficiency +6, so Jack of All Trades +3. Cha 18 + 2 = 20, and 21 (+5) with the boon. Dex 16 + 2 = 18 (+4).
    expect(numbers(20)).toEqual({
      scores: [8, 18, 14, 13, 10, 21],
      saves: [-1, 10, 2, 1, 0, 11], // Dex 4 + 6, Cha 5 + 6
      hp: 143, // 8 + 2, then 19 × (5 + 2)
      ac: 15, // leather 11 + 4
      initiative: 10, // 4 + 6
      dc: 19, attack: 11, // 8 + 6 + 5, and 6 + 5
      slots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
      inspiration: [5, 'D12'],
      skills: {
        performance: 17, deception: 17, // Expertise: 5 + 6 × 2
        stealth: 16, // Expertise: 4 + 6 × 2
        'sleight-of-hand': 10, // 4 + 6
        arcana: 7, perception: 6, // 1 + 6 and 0 + 6
        athletics: 2, acrobatics: 7, history: 4, // Jack of All Trades: -1 + 3, 4 + 3, 1 + 3
      },
      spells: [4, 22, ['guidance', 'counterspell', 'power-word-heal', 'power-word-kill']],
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(bard, 'prepared').count, 20)).toBe(choices['bard:prepared'].length);
  });
});
