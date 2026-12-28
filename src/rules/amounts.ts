// Works out an Amount for a character, and whether a bonus's condition is met.

import { valueAt, type Ability, type Amount, type Armor, type ByLevel, type Tracker, type When } from './types';

export interface Standing {
  level: number;
  proficiencyBonus: number;
  mods: Record<Ability, number | null>;
  worn: Armor | undefined;
}

/** null when the ability score it follows is missing. */
export function amount(a: Amount, s: Standing): number | null {
  if (typeof a === 'number') return a;
  if ('byLevel' in a) return valueAt(a.byLevel, s.level);
  if ('proficiencyBonus' in a) return s.proficiencyBonus;
  if ('perLevel' in a) return a.perLevel * s.level;
  const mod = s.mods[a.ability];
  return mod === null ? null : Math.max(mod, a.min);
}

export function holds(when: When | undefined, worn: Armor | undefined, shield: boolean): boolean {
  switch (when) {
    case 'armored':
      return worn !== undefined;
    case 'unarmored':
      return worn === undefined;
    case 'unarmoredNoShield':
      return worn === undefined && !shield;
    case 'notHeavy':
      return worn?.category !== 'heavy';
    default:
      return true;
  }
}

/** A tracker's maximum may be bare steps by level, which have only numbers for keys. */
export const isByLevel = (max: Tracker['max']): max is ByLevel =>
  typeof max === 'object' && max !== null && Object.keys(max).every((key) => /^\d+$/.test(key));

/** A tracker's maximum, whichever way it is written. null for no limit. */
export function maxAmount(max: Tracker['max']): Amount | null {
  if (max === 'proficiencyBonus') return { proficiencyBonus: true };
  return isByLevel(max) ? { byLevel: max } : max;
}
