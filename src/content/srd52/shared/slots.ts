// Spell slots by character level, as `{level: {spell level: slots}}`, from the class tables of SRD 5.2.1.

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
