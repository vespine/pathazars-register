import { describe, expect, test } from 'vitest';
import { armor } from './armor';

describe('armour', () => {
  test('light and medium', () => {
    expect(armor.map((a) => [a.id, a.category, a.base, a.maxDex, a.stealthDisadvantage])).toEqual([
      ['padded', 'light', 11, null, true],
      ['leather', 'light', 11, null, false],
      ['studded-leather', 'light', 12, null, false],
      ['hide', 'medium', 12, 2, false],
      ['chain-shirt', 'medium', 13, 2, false],
      ['scale-mail', 'medium', 14, 2, true],
      ['breastplate', 'medium', 14, 2, false],
      ['half-plate', 'medium', 15, 2, true],
    ]);
  });
});
