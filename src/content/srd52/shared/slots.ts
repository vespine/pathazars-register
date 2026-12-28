// Spell slots, as `{level: {spell level: slots}}`, and prepared spells, by character level, from the class
// tables of SRD 5.2.1.

import type { ByLevel } from '../../../rules/types';

/** `rows` has one row a level, with the slots of spell levels 1, 2, 3 and up. */
const table = (rows: number[][]): Record<number, ByLevel> =>
  Object.fromEntries(rows.map((row, i) => [i + 1, Object.fromEntries(row.map((slots, j) => [j + 1, slots]))]));

/** Bard, Cleric, Druid, Sorcerer and Wizard. */
export const FULL_SLOTS = table([
  [2],
  [3],
  [4, 2],
  [4, 3],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
]);

/** How many spells a Bard, Cleric or Druid prepares. */
export const FULL_PREPARED: ByLevel = {
  1: 4, 2: 5, 3: 6, 4: 7, 5: 9, 6: 10, 7: 11, 8: 12, 9: 14, 10: 15, 11: 16, 13: 17, 15: 18, 17: 19, 18: 20, 19: 21, 20: 22,
};

/** Paladin and Ranger. */
export const HALF_SLOTS = table([
  [2],
  [2],
  [3],
  [3],
  [4, 2],
  [4, 2],
  [4, 3],
  [4, 3],
  [4, 3, 2],
  [4, 3, 2],
  [4, 3, 3],
  [4, 3, 3],
  [4, 3, 3, 1],
  [4, 3, 3, 1],
  [4, 3, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 1],
  [4, 3, 3, 3, 2],
  [4, 3, 3, 3, 2],
]);

/** How many spells a Paladin or Ranger prepares. */
export const HALF_PREPARED: ByLevel = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 7: 7, 9: 9, 11: 10, 13: 11, 15: 12, 17: 14, 19: 15 };

/** Warlock, whose slots are all of one level. Only the levels that change them. */
export const PACT_SLOTS: Record<number, ByLevel> = {
  1: { 1: 1 },
  2: { 1: 2 },
  3: { 2: 2 },
  5: { 3: 2 },
  7: { 4: 2 },
  9: { 5: 2 },
  11: { 5: 3 },
  17: { 5: 4 },
};
