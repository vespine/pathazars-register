import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { derive } from '../../../rules/derive';
import { builtIn as library } from '../../index';
import { choice, feature } from '../../testHelpers';
import { champion, fighter } from './fighter';

/** A level 5 Dwarf Fighter with Constitution 14. */
const character = (changes: Partial<Character> = {}): Character => ({
  ...newCharacter(),
  level: 5,
  speciesId: 'dwarf',
  classId: 'fighter',
  baseScores: { str: 15, dex: 14, con: 14, int: 8, wis: 10, cha: 12 },
  ...changes,
});

const sheet = (changes: Partial<Character> = {}) => derive(character(changes), library);
/** A value at each level that changes it, as [level, value]. */
const steps = (at: (level: number) => number | null | undefined) =>
  Array.from({ length: 20 }, (_, i) => [i + 1, at(i + 1)] as const).filter(([l, v]) => l === 1 || v !== at(l - 1));
const uses = (id: string) =>
  steps((level) => sheet({ level }).features.find((f) => f.feature.id === id)?.tracker?.max ?? 0);

describe('Fighter', () => {
  test('core traits', () => {
    expect(fighter).toMatchObject({
      id: 'fighter', name: 'Fighter', hitDie: 10, fixedHp: 6, saves: ['str', 'con'],
      weapons: ['Simple weapons', 'Martial weapons'], armor: ['light', 'medium', 'heavy'], shields: true, tools: [],
      suggestedScores: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
    });
  });

  test('chooses 2 skills and an equipment package', () => {
    const skills = choice(fighter, 'skills');
    expect(skills).toMatchObject({ kind: 'skill', count: { 1: 2 } });
    expect(skills.options.map((o) => o.id)).toEqual([
      'acrobatics', 'animal-handling', 'athletics', 'history', 'insight',
      'intimidation', 'perception', 'persuasion', 'survival',
    ]);
    const equipment = choice(fighter, 'equipment');
    expect(equipment).toMatchObject({ kind: 'equipment', count: { 1: 1 } });
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Chain Mail, Greatsword, Flail, 8 Javelins, Dungeoneer’s Pack, 4 GP'],
      ['B', 'Studded Leather Armor, Scimitar, Shortsword, Longbow, 20 Arrows, Quiver, Dungeoneer’s Pack, 11 GP'],
      ['C', '155 GP'],
    ]);
  });

  test('gains its features at the right levels', () => {
    expect(fighter.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [1, 'fighting-style', 'Fighting Style'], [1, 'second-wind', 'Second Wind'], [1, 'weapon-mastery', 'Weapon Mastery'],
      [2, 'action-surge', 'Action Surge'], [2, 'tactical-mind', 'Tactical Mind'],
      [3, 'fighter-subclass', 'Fighter Subclass'],
      [4, 'ability-score-improvement', 'Ability Score Improvement'],
      [5, 'extra-attack', 'Extra Attack'], [5, 'tactical-shift', 'Tactical Shift'],
      [6, 'ability-score-improvement-6', 'Ability Score Improvement (level 6)'],
      [8, 'ability-score-improvement-8', 'Ability Score Improvement (level 8)'],
      [9, 'indomitable', 'Indomitable'], [9, 'tactical-master', 'Tactical Master'],
      [11, 'two-extra-attacks', 'Two Extra Attacks'],
      [12, 'ability-score-improvement-12', 'Ability Score Improvement (level 12)'],
      [13, 'studied-attacks', 'Studied Attacks'],
      [14, 'ability-score-improvement-14', 'Ability Score Improvement (level 14)'],
      [16, 'ability-score-improvement-16', 'Ability Score Improvement (level 16)'],
      [19, 'epic-boon', 'Epic Boon'],
      [20, 'three-extra-attacks', 'Three Extra Attacks'],
    ]);
    expect(feature(fighter, 'ability-score-improvement').text).toContain('at Fighter levels 6, 8, 12, 14, and 16.');
    expect(feature(fighter, 'epic-boon').text).toContain('Boon of Combat Prowess is recommended.');
  });

  test('has as many uses as the features table gives', () => {
    expect(uses('second-wind')).toEqual([[1, 2], [4, 3], [10, 4]]);
    expect(uses('action-surge')).toEqual([[1, 0], [2, 1], [17, 2]]);
    expect(uses('indomitable')).toEqual([[1, 0], [9, 1], [13, 2], [17, 3]]);
  });

  test('gets its uses back on the right rests', () => {
    const rests = (id: string) => {
      const { shortRest, longRest } = feature(fighter, id).tracker!;
      return [shortRest, longRest];
    };
    expect(rests('second-wind')).toEqual([1, 'all']);
    expect(rests('action-surge')).toEqual(['all', 'all']);
    expect(rests('indomitable')).toEqual([0, 'all']);
  });

  test('masters 3 to 6 of all the weapons', () => {
    expect(steps((level) => sheet({ level }).choices.find((a) => a.key === 'fighter:weapon-mastery')?.count)).toEqual([
      [1, 3], [4, 4], [10, 5], [16, 6],
    ]);
    expect(choice(fighter, 'weapon-mastery')).toMatchObject({ kind: 'plain' });
    expect(choice(fighter, 'weapon-mastery').options).toHaveLength(38);
  });

  test('a level 5 Dwarf Fighter with Constitution 14 has 49 hit points', () => {
    expect(sheet().hpMax).toBe(49);
  });

  test('Defense adds 1 to Armour Class in armour', () => {
    const defense = { 'fighter:fighting-style': ['defense'] };
    expect(sheet({ armorId: 'chain-mail', shield: true, choices: defense }).ac).toBe(19);
    expect(sheet({ armorId: 'chain-mail', shield: true }).ac).toBe(18);
    expect(sheet({ choices: defense }).ac).toBe(12);
  });
});

describe('Champion', () => {
  test('gains its features at the right levels', () => {
    expect(champion).toMatchObject({ id: 'champion', name: 'Champion', classId: 'fighter' });
    expect(champion.features.map((f) => [f.level, f.id, f.name])).toEqual([
      [3, 'improved-critical', 'Improved Critical'], [3, 'remarkable-athlete', 'Remarkable Athlete'],
      [7, 'additional-fighting-style', 'Additional Fighting Style'],
      [10, 'heroic-warrior', 'Heroic Warrior'],
      [15, 'superior-critical', 'Superior Critical'],
      [18, 'survivor', 'Survivor'],
    ]);
  });

  test('its second Fighting Style can’t be the first one again', () => {
    const picks = (second: string) =>
      sheet({
        level: 7,
        choices: {
          'fighter:subclass': ['champion'],
          'fighter:fighting-style': ['defense'],
          'champion:additional-fighting-style': [second],
        },
      }).choices.find((a) => a.key === 'champion:additional-fighting-style')!;
    expect(picks('defense')).toMatchObject({ count: 1, chosen: [], unavailable: ['defense'] });
    expect(picks('archery').chosen).toEqual(['archery']);
  });
});
