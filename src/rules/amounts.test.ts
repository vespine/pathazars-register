import { describe, expect, it } from 'vitest';
import { amount, holds, isByLevel, type Standing } from './amounts';
import type { Armor } from './types';

const standing = (overrides: Partial<Standing> = {}): Standing => ({
  level: 3,
  proficiencyBonus: 2,
  mods: { str: 0, dex: 2, con: 1, int: 0, wis: 3, cha: null },
  worn: undefined,
  ...overrides,
});
const armor = (category: Armor['category']): Armor => ({
  id: category, name: category, category, base: 12, maxDex: null, stealthDisadvantage: false,
});

describe('amount', () => {
  it('gives a fixed number and the Proficiency Bonus', () => {
    expect(amount(-2, standing())).toBe(-2);
    expect(amount({ proficiencyBonus: true }, standing({ proficiencyBonus: 4 }))).toBe(4);
  });

  it('steps by level', () => {
    const steps = { byLevel: { 1: 1, 5: 2 } };
    expect(amount(steps, standing({ level: 4 }))).toBe(1);
    expect(amount(steps, standing({ level: 5 }))).toBe(2);
    expect(amount({ byLevel: { 3: 1 } }, standing({ level: 2 }))).toBe(0);
  });

  it('follows an ability modifier, but no lower than its minimum', () => {
    const uses = { ability: 'cha', min: 1 } as const;
    const { mods } = standing();
    expect(amount(uses, standing({ mods: { ...mods, cha: -1 } }))).toBe(1);
    expect(amount(uses, standing({ mods: { ...mods, cha: 3 } }))).toBe(3);
    expect(amount(uses, standing())).toBeNull();
  });

  it('multiplies by level', () => {
    expect(amount({ perLevel: 5 }, standing({ level: 3 }))).toBe(15);
  });
});

describe('holds', () => {
  it.each([
    ['always', [true, true, true, true]],
    [undefined, [true, true, true, true]],
    ['armored', [false, true, true, true]],
    ['unarmored', [true, false, false, false]],
    ['unarmoredNoShield', [true, false, false, false]],
    ['notHeavy', [true, true, true, false]],
  ] as const)('%s, unarmoured and in light, medium and heavy armour', (when, expected) => {
    const worn = [undefined, armor('light'), armor('medium'), armor('heavy')];
    expect(worn.map((a) => holds(when, a, false))).toEqual(expected);
  });

  it('counts a Shield only against what rules one out', () => {
    expect(holds('unarmoredNoShield', undefined, true)).toBe(false);
    expect(holds('unarmored', undefined, true)).toBe(true);
  });
});

describe('isByLevel', () => {
  it('tells raw steps from a named amount by their keys', () => {
    expect(isByLevel({ 1: 2, 3: 3 })).toBe(true);
    expect(isByLevel({})).toBe(true);
    for (const named of [{ byLevel: { 1: 2 } }, { proficiencyBonus: true }, { ability: 'cha', min: 1 }, { perLevel: 5 }]) {
      expect(isByLevel(named as never)).toBe(false);
    }
    expect([4, 'proficiencyBonus', null].map((max) => isByLevel(max as never))).toEqual([false, false, false]);
  });
});
