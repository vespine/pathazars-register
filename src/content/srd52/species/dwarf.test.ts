import { describe, expect, test } from 'vitest';
import { feature } from '../../testHelpers';
import { dwarf } from './dwarf';

describe('Dwarf', () => {
  test('traits', () => {
    expect(dwarf).toMatchObject({ id: 'dwarf', creatureType: 'Humanoid', size: 'Medium', speed: 30 });
    expect(dwarf.features.map((f) => f.name)).toEqual([
      'Darkvision', 'Dwarven Resilience', 'Dwarven Toughness', 'Stonecunning',
    ]);
    expect(feature(dwarf, 'darkvision').text).toContain('120 feet');
    expect(feature(dwarf, 'dwarven-toughness').effects).toEqual([
      { kind: 'bonus', target: 'hpPerLevel', value: 1 },
    ]);
    expect(feature(dwarf, 'stonecunning').tracker).toEqual({
      id: 'stonecunning', name: 'Stonecunning', max: 'proficiencyBonus', shortRest: 0, longRest: 'all',
    });
  });
});
