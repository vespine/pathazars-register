import { describe, expect, test } from 'vitest';
import { newCharacter } from '../../../character/model';
import { copyOf } from '../../../homebrew/model';
import { derive } from '../../../rules/derive';
import { buildLibrary, builtIn as library } from '../../index';
import { choice, feature } from '../../testHelpers';
import { barbarian, berserker } from './barbarian';

const BARBARIAN_SKILLS = ['animal-handling', 'athletics', 'intimidation', 'nature', 'perception', 'survival'];

describe('Barbarian', () => {
  test('core traits', () => {
    expect(barbarian).toMatchObject({
      id: 'barbarian', hitDie: 12, fixedHp: 7, saves: ['str', 'con'],
      weapons: ['Simple weapons', 'Martial weapons'], armor: ['light', 'medium'], shields: true, tools: [],
      suggestedScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
    });
  });

  test('chooses 2 skills and an equipment package', () => {
    const skills = choice(barbarian, 'skills');
    expect(skills.kind).toBe('skill');
    expect(skills.count).toEqual({ 1: 2 });
    expect(skills.options.map((o) => o.id)).toEqual(BARBARIAN_SKILLS);
    const equipment = choice(barbarian, 'equipment');
    expect(equipment.kind).toBe('equipment');
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP'],
      ['B', '75 GP'],
    ]);
  });

  test('gains its features at the right levels', () => {
    expect(barbarian.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Rage'], [1, 'Unarmored Defense'], [1, 'Weapon Mastery'],
      [2, 'Danger Sense'], [2, 'Reckless Attack'],
      [3, 'Barbarian Subclass'], [3, 'Primal Knowledge'],
      [4, 'Ability Score Improvement'],
      [5, 'Extra Attack'], [5, 'Fast Movement'],
    ]);
  });

  test('tracks Rages', () => {
    expect(feature(barbarian, 'rage').tracker).toEqual({
      id: 'rage', name: 'Rages', max: { 1: 2, 3: 3 }, shortRest: 1, longRest: 'all',
    });
  });

  test('has the Rage Damage column of the features table', () => {
    expect(feature(barbarian, 'rage').column).toEqual({ name: 'Rage Damage', values: { 1: '+2', 9: '+3', 16: '+4' } });
    expect(feature(barbarian, 'rage').text).not.toContain('+2');
  });

  test('applies Unarmored Defense and Fast Movement', () => {
    expect(feature(barbarian, 'unarmored-defense').effects).toEqual([
      { kind: 'unarmoredAc', abilities: ['dex', 'con'] },
    ]);
    expect(feature(barbarian, 'fast-movement').effects).toEqual([
      { kind: 'bonus', target: 'speed', value: 10, when: 'notHeavy' },
    ]);
  });

  test('masters Simple or Martial Melee weapons', () => {
    const mastery = feature(barbarian, 'weapon-mastery').choices![0]!;
    expect(mastery).toMatchObject({ kind: 'plain', count: { 1: 2, 4: 3 } });
    // From the Weapons table: Simple Melee, then Martial Melee.
    expect(mastery.options.map((o) => [o.name, o.text])).toEqual(
      [
        ['Club', 'Slow'], ['Dagger', 'Nick'], ['Greatclub', 'Push'], ['Handaxe', 'Vex'],
        ['Javelin', 'Slow'], ['Light Hammer', 'Nick'], ['Mace', 'Sap'], ['Quarterstaff', 'Topple'],
        ['Sickle', 'Nick'], ['Spear', 'Sap'],
        ['Battleaxe', 'Topple'], ['Flail', 'Sap'], ['Glaive', 'Graze'], ['Greataxe', 'Cleave'],
        ['Greatsword', 'Graze'], ['Halberd', 'Cleave'], ['Lance', 'Topple'], ['Longsword', 'Sap'],
        ['Maul', 'Topple'], ['Morningstar', 'Sap'], ['Pike', 'Push'], ['Rapier', 'Vex'],
        ['Scimitar', 'Nick'], ['Shortsword', 'Vex'], ['Trident', 'Topple'], ['Warhammer', 'Push'],
        ['War Pick', 'Sap'], ['Whip', 'Slow'],
      ].map(([name, property]) => [name, `Mastery: ${property}`]),
    );
  });

  test('has level 3 and 4 choices', () => {
    expect(choice(barbarian, 'subclass')).toMatchObject({ kind: 'subclass', count: { 1: 1 }, options: [] });
    const primal = choice(barbarian, 'primal-knowledge');
    expect(primal).toMatchObject({ kind: 'skill', count: { 1: 1 } });
    expect(primal.options.map((o) => o.id)).toEqual(BARBARIAN_SKILLS);
    const asi = choice(barbarian, 'ability-score-improvement');
    expect(asi).toMatchObject({ kind: 'abilityBoost', count: { 1: 2 }, maxEach: 2 });
    expect(asi.options.map((o) => o.id)).toEqual(['str', 'dex', 'con', 'int', 'wis', 'cha']);
  });

  test('offers each choice from the right level', () => {
    const offered = (level: number) =>
      derive({ ...newCharacter(), classId: 'barbarian', level }, library).choices
        .filter((a) => a.key.startsWith('barbarian:'))
        .map((a) => [a.key.slice('barbarian:'.length), a.count]);
    const first = [['skills', 2], ['equipment', 1], ['weapon-mastery', 2]];
    const third = [...first, ['subclass', 1], ['primal-knowledge', 1]];
    const fourth = [['skills', 2], ['equipment', 1], ['weapon-mastery', 3], ...third.slice(3), ['ability-score-improvement', 2]];
    expect([1, 2, 3, 4, 5].map(offered)).toEqual([first, first, third, fourth, fourth]);
  });

  test('a copy with the subclass feature moved to level 1 offers it at level 1', () => {
    const copy = copyOf('class', barbarian);
    copy.item.features.find((f) => f.id === 'barbarian-subclass')!.level = 1;
    const sheet = derive({ ...newCharacter(), classId: copy.id }, buildLibrary([copy]));
    expect(sheet.choices.find((a) => a.choice.kind === 'subclass')).toMatchObject({
      count: 1, choice: { options: [{ id: 'berserker' }] },
    });
  });

  test('Berserker gains Frenzy at level 3', () => {
    expect(berserker).toMatchObject({ id: 'berserker', classId: 'barbarian' });
    expect(berserker.features.map((f) => [f.level, f.name])).toEqual([[3, 'Frenzy']]);
  });
});
