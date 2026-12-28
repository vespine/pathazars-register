import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { builtIn as library } from '../../index';
import { choice, feature, steps } from '../../testHelpers';
import { artisansTools, musicalInstruments } from '../shared/tools';
import { monk, openHand } from './monk';

const MONK_SKILLS = ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'];

/** A level 2 Wood Elf Monk. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  level: 2,
  speciesId: 'elf',
  classId: 'monk',
  baseScores: { str: 12, dex: 16, con: 13, int: 10, wis: 14, cha: 8 },
  choices: { 'elf:elven-lineage': ['wood-elf'] },
  ...changes,
});

const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
const tracked = (c: Character) =>
  Object.fromEntries(
    derive(c, library).features.flatMap((f) => (f.tracker ? [[f.tracker.key, f.tracker]] : [])),
  );

describe('Monk', () => {
  test('core traits', () => {
    expect(monk).toMatchObject({
      id: 'monk', name: 'Monk', hitDie: 8, fixedHp: 5, saves: ['str', 'dex'],
      weapons: ['Simple weapons', 'Martial weapons that have the Light property'],
      armor: [], shields: false, tools: [],
      suggestedScores: { str: 12, dex: 15, con: 13, int: 10, wis: 14, cha: 8 },
    });
  });

  test('chooses 2 skills, a tool and an equipment package', () => {
    const skills = choice(monk, 'skills');
    expect(skills).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(skills.options.map((o) => o.id)).toEqual(MONK_SKILLS);
    const tool = choice(monk, 'tool');
    expect(tool).toMatchObject({ kind: 'tool', count: { 1: 1 } });
    expect(tool.options).toEqual([...artisansTools, ...musicalInstruments]);
    expect(tool.options).toHaveLength(27);
    const equipment = choice(monk, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Spear, 5 Daggers, Artisan’s Tools or Musical Instrument chosen for the tool proficiency above, Explorer’s Pack, 11 GP'],
      ['B', '50 GP'],
    ]);
  });

  test('gains its features at the right levels', () => {
    expect(monk.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Martial Arts'], [1, 'Unarmored Defense'],
      [2, 'Monk’s Focus'], [2, 'Unarmored Movement'], [2, 'Uncanny Metabolism'],
      [3, 'Deflect Attacks'], [3, 'Monk Subclass'],
      [4, 'Ability Score Improvement'], [4, 'Slow Fall'],
      [5, 'Extra Attack'], [5, 'Stunning Strike'],
      [6, 'Empowered Strikes'], [7, 'Evasion'], [8, 'Ability Score Improvement (level 8)'], [9, 'Acrobatic Movement'],
      [10, 'Heightened Focus'], [10, 'Self-Restoration'], [12, 'Ability Score Improvement (level 12)'], [13, 'Deflect Energy'],
      [14, 'Disciplined Survivor'], [15, 'Perfect Focus'], [16, 'Ability Score Improvement (level 16)'],
      [18, 'Superior Defense'], [19, 'Epic Boon'], [20, 'Body and Mind'],
    ]);
    expect(monk.features.filter((f) => f.level > 5).map((f) => f.id)).toEqual([
      'empowered-strikes', 'evasion', 'ability-score-improvement-8', 'acrobatic-movement', 'heightened-focus',
      'self-restoration', 'ability-score-improvement-12', 'deflect-energy', 'disciplined-survivor', 'perfect-focus',
      'ability-score-improvement-16', 'superior-defense', 'epic-boon', 'body-and-mind',
    ]);
  });

  test('has the Martial Arts column of the features table', () => {
    expect(feature(monk, 'martial-arts').column).toEqual({
      name: 'Martial Arts die', values: { 1: '1d6', 5: '1d8', 11: '1d10', 17: '1d12' },
    });
  });

  test('applies Unarmored Defense and Unarmored Movement', () => {
    expect(feature(monk, 'unarmored-defense').effects).toEqual([
      { kind: 'unarmoredAc', abilities: ['dex', 'wis'], shield: false },
    ]);
    expect(feature(monk, 'unarmored-movement').effects).toEqual([
      {
        kind: 'bonus', target: 'speed', value: { byLevel: { 1: 10, 6: 15, 10: 20, 14: 25, 18: 30 } },
        when: 'unarmoredNoShield',
      },
    ]);
  });

  test('gets faster as the Unarmored Movement column gives, and shows it', () => {
    // A Wood Elf's Speed is 35 feet.
    expect(steps((level) => sheet({ level }).speed)).toEqual([[1, 35], [2, 45], [6, 50], [10, 55], [14, 60], [18, 65]]);
    expect(feature(monk, 'unarmored-movement').column).toEqual({
      name: 'Speed bonus without armour or Shield',
      values: { 2: '+10 ft.', 6: '+15 ft.', 10: '+20 ft.', 14: '+25 ft.', 18: '+30 ft.' },
    });
    const shown = (level: number) =>
      sheet({ level }).features.find((f) => f.feature.id === 'unarmored-movement')?.column?.value;
    expect(steps(shown)).toEqual([
      [1, undefined], [2, '+10 ft.'], [6, '+15 ft.'], [10, '+20 ft.'], [14, '+25 ft.'], [18, '+30 ft.'],
    ]);
  });

  test('has as many Focus Points as its level, from level 2', () => {
    for (let level = 2; level <= 20; level++) {
      expect(tracked(character({ level }))['monk:focus-points']!.max, `level ${level}`).toBe(level);
    }
  });

  test('improves ability scores again at levels 8, 12 and 16, each with a choice of its own', () => {
    for (const level of [8, 12, 16]) {
      const id = `ability-score-improvement-${level}`;
      expect(choice(monk, id)).toMatchObject({
        kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2, label: `Ability Score Improvement (level ${level})`,
      });
    }
  });

  test('Disciplined Survivor trains every save at level 14', () => {
    const saves = (level: number) =>
      Object.entries(sheet({ level }).abilities).flatMap(([id, a]) => (a.saveProficient ? [id] : [])).join(' ');
    expect(steps(saves)).toEqual([[1, 'str dex'], [14, 'str dex con int wis cha']]);
  });

  test('Body and Mind raises Dexterity and Wisdom by 4 at level 20, to 25 at most', () => {
    expect(sheet({ level: 19 }).abilities).toMatchObject({ dex: { score: 16 }, wis: { score: 14 } });
    expect(sheet({ level: 20 }).abilities).toMatchObject({ dex: { score: 20 }, wis: { score: 18 } });
    expect(feature(monk, 'body-and-mind').effects).toEqual([
      { kind: 'ability', ability: 'dex', value: 4, max: 25 },
      { kind: 'ability', ability: 'wis', value: 4, max: 25 },
    ]);
    // Past the usual 20.
    const high = { str: 12, dex: 20, con: 13, int: 10, wis: 19, cha: 8 };
    expect(sheet({ level: 20, baseScores: high }).abilities).toMatchObject({ dex: { score: 24 }, wis: { score: 23 } });
  });

  test('is recommended the Boon of Irresistible Offense', () => {
    expect(feature(monk, 'epic-boon').text).toContain('Boon of Irresistible Offense is recommended.');
    expect(choice(monk, 'epic-boon').label).toBe('Monk Epic Boon');
  });

  test('tracks Focus Points and Uncanny Metabolism', () => {
    expect(feature(monk, 'monks-focus').tracker).toEqual({
      id: 'focus-points', name: 'Focus Points', max: { perLevel: 1 }, shortRest: 'all', longRest: 'all',
    });
    expect(feature(monk, 'uncanny-metabolism').tracker).toEqual({
      id: 'uncanny-metabolism', name: 'Uncanny Metabolism', max: { 1: 1 }, shortRest: 0, longRest: 'all',
    });
  });

  test('has level 3 and 4 choices', () => {
    expect(choice(monk, 'subclass')).toMatchObject({ kind: 'subclass', count: { 1: 1 }, options: [] });
    expect(choice(monk, 'ability-score-improvement')).toMatchObject({ kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2 });
    expect(feature(monk, 'ability-score-improvement').text).toContain('at Monk levels 8, 12, and 16.');
  });

  test('a level 2 Wood Elf Monk has Armour Class 15, speed 45 and 2 Focus Points', () => {
    const sheet = derive(character(), library);
    expect(sheet.ac).toBe(15);
    expect(sheet.speed).toBe(45);
    expect(tracked(character())['monk:focus-points']!.max).toBe(2);
  });

  test('armour takes the extra speed away', () => {
    expect(derive(character({ armorId: 'leather' }), library).speed).toBe(35);
  });

  test('a level 5 Monk has 33 Hit Points and 5 Focus Points, which a Short Rest brings back', () => {
    const spent = character({ level: 5, trackersUsed: { 'monk:focus-points': 5, 'monk:uncanny-metabolism': 1 } });
    expect(derive(spent, library).hpMax).toBe(33);
    expect(tracked(spent)['monk:focus-points']).toMatchObject({ max: 5, used: 5 });
    const rested = tracked(rest(spent, 'short', library));
    expect(rested['monk:focus-points']!.used).toBe(0);
    expect(rested['monk:uncanny-metabolism']!.used).toBe(1);
    expect(tracked(rest(spent, 'long', library))['monk:uncanny-metabolism']!.used).toBe(0);
  });

  test('a Shield in hand turns off Unarmored Defense and Unarmored Movement, trained with it or not', () => {
    const dwarf = { level: 20, speciesId: 'dwarf', baseScores: { str: 12, dex: 20, con: 13, int: 10, wis: 14, cha: 8 } };
    const without = sheet(dwarf);
    expect([without.ac, without.speed]).toEqual([21, 60]);
    const untrained = sheet({ ...dwarf, shield: true });
    expect([untrained.ac, untrained.speed]).toEqual([17, 30]);
    const trained = derive(character({ ...dwarf, shield: true }), {
      ...library,
      classes: [{ ...monk, shields: true }],
    });
    expect([trained.ac, trained.speed]).toEqual([19, 30]);
  });

  test('the Shield leaves a Barbarian’s Unarmored Defense, which allows one, as it is', () => {
    const barbarian = { classId: 'barbarian', level: 5 };
    expect(sheet({ ...barbarian, shield: true }).ac).toBe(sheet(barbarian).ac! + 2);
    expect(sheet({ ...barbarian, shield: true }).speed).toBe(sheet(barbarian).speed);
  });

  test('Warrior of the Open Hand has as many uses of Wholeness of Body as its Wisdom modifier, at least 1', () => {
    const chosen = { 'elf:elven-lineage': ['wood-elf'], 'monk:subclass': ['open-hand'] };
    const uses = (wis: number, level = 6) =>
      tracked(character({ level, choices: chosen, baseScores: { str: 12, dex: 16, con: 13, int: 10, wis, cha: 8 } }))[
        'open-hand:wholeness-of-body'
      ];
    expect(uses(14, 5)).toBeUndefined();
    expect(uses(14)!.max).toBe(2);
    expect(uses(8)!.max).toBe(1);
    expect(uses(14, 20)!.max).toBe(4);
    const { shortRest, longRest } = openHand.features.find((f) => f.id === 'wholeness-of-body')!.tracker!;
    expect([shortRest, longRest]).toEqual([0, 'all']);
  });

  test('Warrior of the Open Hand gains its features at the right levels', () => {
    expect(openHand).toMatchObject({ id: 'open-hand', name: 'Warrior of the Open Hand', classId: 'monk' });
    expect(openHand.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'open-hand-technique', 'Open Hand Technique'],
      [6, 'wholeness-of-body', 'Wholeness of Body'],
      [11, 'fleet-step', 'Fleet Step'],
      [17, 'quivering-palm', 'Quivering Palm'],
    ]);
  });
});
