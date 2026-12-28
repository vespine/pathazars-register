import { describe, expect, test } from 'vitest';
import { armor } from './armor';

describe('armour', () => {
  test('light, medium and heavy', () => {
    expect(armor.map((a) => [a.id, a.category, a.base, a.maxDex, a.stealthDisadvantage])).toEqual([
      ['padded', 'light', 11, null, true],
      ['leather', 'light', 11, null, false],
      ['studded-leather', 'light', 12, null, false],
      ['hide', 'medium', 12, 2, false],
      ['chain-shirt', 'medium', 13, 2, false],
      ['scale-mail', 'medium', 14, 2, true],
      ['breastplate', 'medium', 14, 2, false],
      ['half-plate', 'medium', 15, 2, true],
      ['ring-mail', 'heavy', 14, 0, true],
      ['chain-mail', 'heavy', 16, 0, true],
      ['splint', 'heavy', 17, 0, true],
      ['plate', 'heavy', 18, 0, true],
    ]);
  });

  test('only the heavier heavy armour needs Strength', () => {
    expect(armor.filter((a) => a.strength !== undefined).map((a) => [a.name, a.strength])).toEqual([
      ['Chain Mail', 13], ['Splint Armor', 15], ['Plate Armor', 15],
    ]);
  });
});
