import { describe, expect, test } from 'vitest';
import { newCharacter } from '../../../character/model';
import { derive } from '../../../rules/derive';
import { builtIn } from '../../index';
import { halfling } from './halfling';

describe('Halfling', () => {
  test('traits', () => {
    expect(halfling).toMatchObject({
      id: 'halfling', name: 'Halfling', creatureType: 'Humanoid', size: 'Small', speed: 30, choices: [],
    });
    expect(halfling.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Brave'], [1, 'Halfling Nimbleness'], [1, 'Luck'], [1, 'Naturally Stealthy'],
    ]);
  });

  test('on the sheet', () => {
    expect(derive({ ...newCharacter(), speciesId: 'halfling' }, builtIn)).toMatchObject({ size: 'Small', speed: 30 });
  });
});
