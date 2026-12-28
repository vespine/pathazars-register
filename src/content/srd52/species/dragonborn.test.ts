import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { choice, feature, names } from '../../testHelpers';
import { dragonborn } from './dragonborn';

const character = (level: number, speciesId = 'dragonborn'): Character => ({
  ...newCharacter(), level, speciesId, choices: { [`${speciesId}:draconic-ancestry`]: ['silver'] },
});

describe('Dragonborn', () => {
  test('traits', () => {
    expect(dragonborn).toMatchObject({
      id: 'dragonborn', name: 'Dragonborn', creatureType: 'Humanoid', size: 'Medium', speed: 30,
    });
    expect(dragonborn.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Draconic Ancestry'], [1, 'Breath Weapon'], [1, 'Damage Resistance'], [1, 'Darkvision'],
      [5, 'Draconic Flight'],
    ]);
    expect(feature(dragonborn, 'darkvision').text).toBe('You have Darkvision with a range of 60 feet.');
    expect(feature(dragonborn, 'breath-weapon').column!.values).toEqual({ 1: '1d10', 5: '2d10', 11: '3d10', 17: '4d10' });
    expect(feature(dragonborn, 'breath-weapon').tracker).toEqual({
      id: 'breath-weapon', name: 'Breath Weapon', max: 'proficiencyBonus', shortRest: 0, longRest: 'all',
    });
    expect(feature(dragonborn, 'draconic-flight').tracker).toEqual({
      id: 'draconic-flight', name: 'Draconic Flight', max: 1, shortRest: 0, longRest: 'all',
    });
  });

  test('one of ten ancestors, each with its damage type', () => {
    const ancestry = choice(dragonborn, 'draconic-ancestry');
    expect(ancestry).toMatchObject({ kind: 'plain', count: { 1: 1 } });
    expect(ancestry.options.map((o) => [o.id, o.name, o.text])).toEqual([
      ['black', 'Black', 'Acid'], ['blue', 'Blue', 'Lightning'], ['brass', 'Brass', 'Fire'],
      ['bronze', 'Bronze', 'Lightning'], ['copper', 'Copper', 'Acid'], ['gold', 'Gold', 'Fire'],
      ['green', 'Green', 'Poison'], ['red', 'Red', 'Fire'], ['silver', 'Silver', 'Cold'],
      ['white', 'White', 'Cold'],
    ]);
    expect(names(ancestry)).toHaveLength(10);
  });

  test('at level 5 has three breaths of 2d10, and flight', () => {
    const { features } = derive(character(5), builtIn);
    const breath = features.find((f) => f.feature.id === 'breath-weapon')!;
    expect(breath.column!.value).toBe('2d10');
    expect(breath.tracker!.max).toBe(3);
    expect(features.find((f) => f.feature.id === 'draconic-flight')!.tracker!.max).toBe(1);
    const before = derive(character(4), builtIn).features;
    expect(before.find((f) => f.feature.id === 'breath-weapon')!.column!.value).toBe('1d10');
    expect(before.map((f) => f.feature.id)).not.toContain('draconic-flight');
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', dragonborn);
    expect(parseHomebrew(h).ok).toBe(true);
    const copied = derive(character(5, h.id), buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'dragonborn').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive(character(5), builtIn));
  });
});
