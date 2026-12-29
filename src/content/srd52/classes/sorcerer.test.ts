import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { valueAt, type Library } from '../../../rules/types';
import { builtIn as library } from '../../index';
import { byId, choice, feature, steps, testCasterTable, testGivenSpells, type CasterRow } from '../../testHelpers';
import { draconic, sorcerer } from './sorcerer';

const SUGGESTED = { str: 10, dex: 13, con: 14, int: 8, wis: 12, cha: 15 };
const OF_DRAGONS = { 'sorcerer:subclass': ['draconic'] };

/** A Dwarf Soldier Sorcerer with nothing picked. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(), name: 'Sora', speciesId: 'dwarf', classId: 'sorcerer', backgroundId: 'soldier', baseScores: SUGGESTED, ...changes,
});
const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const offers = (changes: Partial<Character>, key: string) => byId(
  sheet(changes).choices.map((a) => ({ ...a, id: a.key })), key,
);
const onSheet = (changes: Partial<Character>, key: string) => sheet(changes).features.find((f) => f.key === key);
const levelsOf = (ids: string[]) => [...new Set(ids.map((id) => byId(library.spells, id).level))].sort((a, b) => a - b);

/** The Sorcerer Features table, page 65, as printed: features, Sorcery Points, Cantrips, Prepared Spells, slots by spell level. */
const TABLE: CasterRow<number | null>[] = [
  [['Spellcasting', 'Innate Sorcery'], null, 4, 2, [2]],
  [['Font of Magic', 'Metamagic'], 2, 4, 4, [3]],
  [['Sorcerer Subclass'], 3, 4, 6, [4, 2]],
  [['Ability Score Improvement'], 4, 5, 7, [4, 3]],
  [['Sorcerous Restoration'], 5, 5, 9, [4, 3, 2]],
  [[], 6, 5, 10, [4, 3, 3]],
  [['Sorcery Incarnate'], 7, 5, 11, [4, 3, 3, 1]],
  [['Ability Score Improvement (level 8)'], 8, 5, 12, [4, 3, 3, 2]],
  [[], 9, 5, 14, [4, 3, 3, 3, 1]],
  [[], 10, 6, 15, [4, 3, 3, 3, 2]],
  [[], 11, 6, 16, [4, 3, 3, 3, 2, 1]],
  [['Ability Score Improvement (level 12)'], 12, 6, 16, [4, 3, 3, 3, 2, 1]],
  [[], 13, 6, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], 14, 6, 17, [4, 3, 3, 3, 2, 1, 1]],
  [[], 15, 6, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [['Ability Score Improvement (level 16)'], 16, 6, 18, [4, 3, 3, 3, 2, 1, 1, 1]],
  [[], 17, 6, 19, [4, 3, 3, 3, 2, 1, 1, 1, 1]],
  [[], 18, 6, 20, [4, 3, 3, 3, 3, 1, 1, 1, 1]],
  [['Epic Boon'], 19, 6, 21, [4, 3, 3, 3, 3, 2, 1, 1, 1]],
  [['Arcane Apotheosis'], 20, 6, 22, [4, 3, 3, 3, 3, 2, 2, 1, 1]],
];

describe('Sorcerer', () => {
  test('core traits', () => {
    expect(sorcerer).toMatchObject({
      id: 'sorcerer', name: 'Sorcerer', hitDie: 6, fixedHp: 4, saves: ['con', 'cha'],
      weapons: ['Simple weapons'], armor: [], shields: false, tools: [], suggestedScores: SUGGESTED,
    });
  });

  test('chooses 2 of its skills and an equipment package', () => {
    expect(choice(sorcerer, 'skills')).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(choice(sorcerer, 'skills').options.map((o) => o.id)).toEqual([
      'arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion',
    ]);
    const equipment = choice(sorcerer, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Spear, 2 Daggers, Arcane Focus (crystal), Dungeoneer’s Pack, 28 GP'],
      ['B', '50 GP'],
    ]);
  });

  testCasterTable(sorcerer, (s) => s.features.find((f) => f.key === 'sorcerer:font-of-magic')?.tracker!.max ?? null, TABLE);

  test('casts with Charisma, from the Sorcerer list alone, with slots back on a Long Rest', () => {
    expect(sheet().castings).toMatchObject([{ key: 'sorcerer:spellcasting', ability: 'cha', restore: 'long', dc: 12, attack: 4 }]);
    const ids = (key: string) => offers({ level: 5 }, key).choice.options.map((o) => o.id);
    expect(levelsOf(ids('sorcerer:cantrips'))).toEqual([0]);
    expect(levelsOf(ids('sorcerer:prepared'))).toEqual([1, 2, 3]);
    for (const id of [...ids('sorcerer:cantrips'), ...ids('sorcerer:prepared')]) {
      expect(byId(library.spells, id).lists, id).toContain('sorcerer');
    }
  });

  test('gets Sorcery Points and Innate Sorcery back on a Long Rest alone', () => {
    const spent = character({ level: 6, trackersUsed: { 'sorcerer:sorcery-points': 5, 'sorcerer:innate-sorcery': 2, 'sorcerer:sorcerous-restoration': 1 } });
    const left = (kind: 'short' | 'long') => {
      const { features } = derive(rest(spent, kind, library), library);
      return ['font-of-magic', 'innate-sorcery', 'sorcerous-restoration'].map((id) => {
        const { max, used } = features.find((f) => f.key === `sorcerer:${id}`)!.tracker!;
        return [max, used];
      });
    };
    expect(left('short')).toEqual([[6, 5], [2, 2], [1, 1]]);
    expect(left('long')).toEqual([[6, 0], [2, 0], [1, 0]]);
  });

  test('Sorcerous Restoration says how many points come back: half the level, rounded down', () => {
    expect(steps((level) => onSheet({ level }, 'sorcerer:sorcerous-restoration')?.column?.value)).toEqual([
      [1, undefined], [5, '2'], [6, '3'], [8, '4'], [10, '5'], [12, '6'], [14, '7'], [16, '8'], [18, '9'], [20, '10'],
    ]);
    expect(feature(sorcerer, 'sorcerous-restoration')).toMatchObject({
      column: { name: 'Sorcery Points to recover' }, tracker: { note: 'Change your Sorcery Points yourself.' },
    });
  });

  test('says what each spell slot costs in Sorcery Points', () => {
    expect(feature(sorcerer, 'font-of-magic').text.split('\n').slice(-5)).toEqual([
      'Level 1 spell slot: 2 Sorcery Points, min. Sorcerer level 2',
      'Level 2 spell slot: 3 Sorcery Points, min. Sorcerer level 3',
      'Level 3 spell slot: 5 Sorcery Points, min. Sorcerer level 5',
      'Level 4 spell slot: 6 Sorcery Points, min. Sorcerer level 7',
      'Level 5 spell slot: 7 Sorcery Points, min. Sorcerer level 9',
    ]);
  });

  test('picks 2 Metamagic options, then 4 at level 10 and 6 at level 17', () => {
    const { options } = choice(sorcerer, 'metamagic');
    expect(options.map((o) => [o.name, o.text!.split('\n')[0]])).toEqual([
      ['Careful Spell', 'Cost: 1 Sorcery Point'], ['Distant Spell', 'Cost: 1 Sorcery Point'],
      ['Empowered Spell', 'Cost: 1 Sorcery Point'], ['Extended Spell', 'Cost: 1 Sorcery Point'],
      ['Heightened Spell', 'Cost: 2 Sorcery Points'], ['Quickened Spell', 'Cost: 2 Sorcery Points'],
      ['Seeking Spell', 'Cost: 1 Sorcery Point'], ['Subtle Spell', 'Cost: 1 Sorcery Point'],
      ['Transmuted Spell', 'Cost: 1 Sorcery Point'], ['Twinned Spell', 'Cost: 1 Sorcery Point'],
    ]);
    const picks = { 'sorcerer:metamagic': options.map((o) => o.id) };
    expect(steps((level) => onSheet({ level, choices: picks }, 'sorcerer:metamagic')?.picks.length)).toEqual([
      [1, undefined], [2, 2], [10, 4], [17, 6],
    ]);
  });

  test('improves ability scores at levels 4, 8, 12 and 16, and is told of Boon of Dimensional Travel', () => {
    expect(feature(sorcerer, 'ability-score-improvement').text).toContain('at Sorcerer levels 8, 12, and 16.');
    expect(feature(sorcerer, 'epic-boon').text).toContain('Boon of Dimensional Travel is recommended.');
  });
});

describe('Draconic Sorcery', () => {
  const given = (level: number) => sheet({ level, choices: OF_DRAGONS }).spells;

  test('gains its features at the right levels', () => {
    expect(draconic).toMatchObject({ id: 'draconic', name: 'Draconic Sorcery', classId: 'sorcerer' });
    expect(draconic.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'draconic-resilience', 'Draconic Resilience'],
      [3, 'draconic-spells', 'Draconic Spells'],
      [6, 'elemental-affinity', 'Elemental Affinity'],
      [14, 'dragon-wings', 'Dragon Wings'],
      [18, 'dragon-companion', 'Dragon Companion'],
    ]);
  });

  test('is introduced by its tagline and paragraph', () => {
    const [tagline, first, ...more] = draconic.description!.split('\n');
    expect(tagline).toBe('Breathe the Magic of Dragons');
    expect(first).toMatch(/^Your innate magic comes .* a dragon for an ancestor\.$/);
    expect(more).toEqual([]);
  });

  test('adds 3 Hit Points at level 3, and 1 more each level', () => {
    const added = (level: number) => sheet({ level, choices: OF_DRAGONS }).hpMax! - sheet({ level }).hpMax!;
    expect([1, 2, 3, 4, 5, 20].map(added)).toEqual([0, 0, 3, 4, 5, 20]);
  });

  describe('armour class', () => {
    // Dex 13 (+1), Cha 15 (+2).
    const ac = (changes: Partial<Character>, lib: Library = library) => derive(character({ level: 3, choices: OF_DRAGONS, ...changes }), lib).ac;

    test('counts Charisma from level 3, without armour', () => {
      expect(ac({ level: 2 })).toBe(11);
      expect(ac({})).toBe(13);
      expect(ac({ armorId: 'leather' })).toBe(12);
    });

    test('a Shield adds to it, but only for someone trained with one', () => {
      expect(ac({ shield: true })).toBe(13);
      const trainedDwarves = {
        ...library,
        species: library.species.map((s) => ({
          ...s,
          features: [...s.features, {
            id: 'shields', name: 'Shields', level: 1, text: '', effects: [{ kind: 'training' as const, training: { shields: true } }],
          }],
        })),
      };
      expect(ac({ shield: true }, trainedDwarves)).toBe(15);
    });
  });

  testGivenSpells(draconic, {
    3: ['alter-self', 'chromatic-orb', 'command', 'dragons-breath'],
    5: ['fear', 'fly'],
    7: ['arcane-eye', 'charm-monster'],
    9: ['legend-lore', 'summon-dragon'],
  });

  test('its spells are cast with Charisma', () => {
    expect(given(20)).toHaveLength(10);
    for (const s of given(20)) expect(s).toMatchObject({ from: 'Draconic Spells', ability: 'cha' });
  });

  test('its text names the same spells', () => {
    const { text, effects } = feature(draconic, 'draconic-spells');
    const [effect] = effects!;
    if (effect?.kind !== 'spells') throw new Error('gives no spells');
    for (const [level, ids] of Object.entries(effect.spells)) {
      expect(text).toContain(`Level ${level}: ${ids.map((id) => byId(library.spells, id).name).join(', ')}`);
    }
  });

  test('casts Summon Dragon once a Long Rest without a slot, from level 18', () => {
    const free = (c: Character) => derive(c, library).spells.flatMap((s) => (s.free ? [[s.spell.id, s.free]] : []));
    const key = 'draconic:draconic-spells/free-summon-dragon';
    const once = { key, max: 1, shortRest: 0, longRest: 'all' };
    const spent = character({ level: 18, choices: OF_DRAGONS, trackersUsed: { [key]: 1 } });
    expect(free({ ...spent, level: 17 })).toEqual([]);
    expect(free(spent)).toEqual([['summon-dragon', { ...once, used: 1 }]]);
    expect(free(rest(spent, 'short', library))).toEqual([['summon-dragon', { ...once, used: 1 }]]);
    expect(free(rest(spent, 'long', library))).toEqual([['summon-dragon', { ...once, used: 0 }]]);
  });

  test('Elemental Affinity is a pick of one damage type, and Dragon Wings work once a Long Rest', () => {
    expect(choice(draconic, 'elemental-affinity')).toMatchObject({ kind: 'plain', count: { 1: 1 } });
    expect(choice(draconic, 'elemental-affinity').options.map((o) => o.name)).toEqual(['Acid', 'Cold', 'Fire', 'Lightning', 'Poison']);
    expect(feature(draconic, 'dragon-wings').tracker).toMatchObject({ max: 1, shortRest: 0, longRest: 'all' });
  });
});

describe('Sora, a finished Dwarf Soldier of Draconic Sorcery', () => {
  // Every pick she makes by level 20, in the order she makes them. Lower levels use the first of them.
  const choices = {
    ...OF_DRAGONS,
    'common:languages': ['elvish', 'halfling'],
    'soldier:ability-scores': ['con', 'con', 'dex'],
    'soldier:gaming-set': ['dice'],
    'soldier:equipment': ['a'],
    'sorcerer:skills': ['arcana', 'persuasion'],
    'sorcerer:equipment': ['a'],
    'sorcerer:cantrips': ['light', 'prestidigitation', 'shocking-grasp', 'sorcerous-burst', 'fire-bolt', 'mage-hand'],
    'sorcerer:prepared': [
      'burning-hands', 'detect-magic', // 2 at level 1
      'magic-missile', 'shield', 'invisibility', 'misty-step', 'web', 'fireball', 'haste', // 9 at level 5
      'counterspell', 'polymorph', 'ice-storm', 'cone-of-cold', 'telekinesis', 'hold-monster', 'disintegrate', // 16 at level 11
      'teleport', 'sunburst', 'wish', 'meteor-swarm', 'chain-lightning', 'fire-storm', // 22 at level 20
    ],
    'sorcerer:metamagic': ['empowered-spell', 'quickened-spell', 'twinned-spell', 'subtle-spell', 'careful-spell', 'distant-spell'],
    'draconic:elemental-affinity': ['fire'],
    'sorcerer:ability-score-improvement': ['cha', 'cha'],
    'sorcerer:ability-score-improvement-8': ['cha', 'dex'],
    'sorcerer:ability-score-improvement-12': ['cha', 'cha'],
    'sorcerer:ability-score-improvement-16': ['dex', 'con'],
    'sorcerer:epic-boon': ['dimensional-travel'],
    'sorcerer:epic-boon/dimensional-travel/ability-score': ['cha'],
  };

  const numbers = (level: number) => {
    const s = sheet({ level, choices });
    const [casting] = s.castings;
    return {
      scores: Object.values(s.abilities).map((a) => a.score),
      saves: Object.values(s.abilities).map((a) => a.save),
      hp: s.hpMax, ac: s.ac, initiative: s.initiative,
      dc: casting!.dc, attack: casting!.attack, slots: casting!.slots.map((x) => x.max),
      points: onSheet({ level, choices }, 'sorcerer:font-of-magic')?.tracker?.max,
      skills: Object.fromEntries(
        ['arcana', 'persuasion', 'athletics', 'intimidation', 'stealth'].map((id) => [id, byId(s.skills, id).bonus]),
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
    // Proficiency +2. Dex 13 + 1 = 14 (+2), Con 14 + 2 = 16 (+3), Cha 15 (+2).
    expect(numbers(1)).toEqual({
      scores: [10, 14, 16, 8, 12, 15],
      saves: [0, 2, 5, -1, 1, 4], // Con 3 + 2, Cha 2 + 2
      hp: 10, // 6 + 3, and 1 for Dwarven Toughness
      ac: 12, // 10 + 2
      initiative: 2,
      dc: 12, attack: 4, // 8 + 2 + 2, and 2 + 2
      slots: [2],
      points: undefined,
      skills: { arcana: 1, persuasion: 4, athletics: 2, intimidation: 4, stealth: 2 }, // -1 + 2, 2 + 2, 0 + 2, 2 + 2, 2
      spells: [4, 2, 0],
    });
  });

  test('level 5', () => {
    // Proficiency +3. Cha 15 + 2 = 17 (+3).
    expect(numbers(5)).toEqual({
      scores: [10, 14, 16, 8, 12, 17],
      saves: [0, 2, 6, -1, 1, 6], // Con 3 + 3, Cha 3 + 3
      hp: 47, // 10, then 4 × (4 + 3 + 1), and 5 for Draconic Resilience
      ac: 15, // 10 + 2 + 3
      initiative: 2,
      dc: 14, attack: 6, // 8 + 3 + 3, and 3 + 3
      slots: [4, 3, 2],
      points: 5,
      skills: { arcana: 2, persuasion: 6, athletics: 3, intimidation: 6, stealth: 2 },
      spells: [5, 9, 6],
    });
  });

  test('level 11', () => {
    // Proficiency +4. Cha 17 + 1 = 18 (+4), Dex 14 + 1 = 15 (+2).
    expect(numbers(11)).toEqual({
      scores: [10, 15, 16, 8, 12, 18],
      saves: [0, 2, 7, -1, 1, 8], // Con 3 + 4, Cha 4 + 4
      hp: 101, // 10, then 10 × (4 + 3 + 1), and 11
      ac: 16, // 10 + 2 + 4
      initiative: 2,
      dc: 16, attack: 8, // 8 + 4 + 4, and 4 + 4
      slots: [4, 3, 3, 3, 2, 1],
      points: 11,
      skills: { arcana: 3, persuasion: 8, athletics: 4, intimidation: 8, stealth: 2 },
      spells: [6, 16, 10],
    });
  });

  test('level 20', () => {
    // Proficiency +6. Cha 18 + 2 = 20, and 21 (+5) with the boon. Dex 15 + 1 = 16 (+3), Con 16 + 1 = 17 (+3).
    expect(numbers(20)).toEqual({
      scores: [10, 16, 17, 8, 12, 21],
      saves: [0, 3, 9, -1, 1, 11], // Con 3 + 6, Cha 5 + 6
      hp: 182, // 10, then 19 × (4 + 3 + 1), and 20
      ac: 18, // 10 + 3 + 5
      initiative: 3,
      dc: 19, attack: 11, // 8 + 6 + 5, and 6 + 5
      slots: [4, 3, 3, 3, 3, 2, 2, 1, 1],
      points: 20,
      skills: { arcana: 5, persuasion: 11, athletics: 6, intimidation: 11, stealth: 3 },
      spells: [6, 22, 10],
    });
  });

  test('has no holes at any level', () => {
    for (let level = 1; level <= 20; level++) expect(sheet({ level, choices }).holes, `level ${level}`).toEqual([]);
    expect(valueAt(choice(sorcerer, 'prepared').count, 20)).toBe(choices['sorcerer:prepared'].length);
  });
});
