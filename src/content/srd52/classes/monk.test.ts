import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive, rest } from '../../../rules/derive';
import { builtIn as library } from '../../index';
import { choice, feature } from '../../testHelpers';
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
    ]);
  });

  test('has the Martial Arts column of the features table', () => {
    expect(feature(monk, 'martial-arts').column).toEqual({ name: 'Martial Arts die', values: { 1: '1d6', 5: '1d8' } });
  });

  test('applies Unarmored Defense and Unarmored Movement', () => {
    expect(feature(monk, 'unarmored-defense').effects).toEqual([
      { kind: 'unarmoredAc', abilities: ['dex', 'wis'], shield: false },
    ]);
    expect(feature(monk, 'unarmored-movement').effects).toEqual([
      { kind: 'bonus', target: 'speed', value: 10, when: 'unarmored' },
    ]);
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

  test('a shield left on from another class adds nothing', () => {
    expect(derive(character({ shield: true }), library).ac).toBe(15);
  });

  test('Warrior of the Open Hand gains Open Hand Technique at level 3', () => {
    expect(openHand).toMatchObject({ id: 'open-hand', name: 'Warrior of the Open Hand', classId: 'monk' });
    expect(openHand.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'open-hand-technique', 'Open Hand Technique'],
    ]);
  });
});
