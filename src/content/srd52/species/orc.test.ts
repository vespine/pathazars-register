import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive, rest } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { orc } from './orc';

const character = (level: number, speciesId = 'orc'): Character => ({ ...newCharacter(), level, speciesId });

describe('Orc', () => {
  test('traits', () => {
    expect(orc).toMatchObject({
      id: 'orc', name: 'Orc', creatureType: 'Humanoid', size: 'Medium', speed: 30, choices: [],
    });
    expect(orc.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Adrenaline Rush'], [1, 'Darkvision'], [1, 'Relentless Endurance'],
    ]);
    expect(orc.features[1]!.text).toBe('You have Darkvision with a range of 120 feet.');
  });

  test('a Short Rest gives back every Adrenaline Rush, but not Relentless Endurance', () => {
    const trackers = (level: number) =>
      derive(character(level), builtIn).features.flatMap((f) => (f.tracker ? [[f.tracker.key, f.tracker.max]] : []));
    expect(trackers(1)).toEqual([['orc:adrenaline-rush', 2], ['orc:relentless-endurance', 1]]);
    expect(trackers(9)).toEqual([['orc:adrenaline-rush', 4], ['orc:relentless-endurance', 1]]);

    const tired = { ...character(1), trackersUsed: { 'orc:adrenaline-rush': 2, 'orc:relentless-endurance': 1 } };
    expect(rest(tired, 'short', builtIn).trackersUsed).toEqual({ 'orc:adrenaline-rush': 0, 'orc:relentless-endurance': 1 });
    expect(rest(tired, 'long', builtIn).trackersUsed).toEqual({ 'orc:adrenaline-rush': 0, 'orc:relentless-endurance': 0 });
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', orc);
    expect(parseHomebrew(h).ok).toBe(true);
    const copied = derive(character(5, h.id), buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'orc').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive(character(5), builtIn));
  });
});
