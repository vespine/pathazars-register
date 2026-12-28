import { expect, test } from 'vitest';
import { valueAt, type ByLevel } from '../../../rules/types';
import { FULL_PREPARED, HALF_PREPARED } from './slots';

const row = (counts: ByLevel) => Array.from({ length: 20 }, (_, i) => valueAt(counts, i + 1));

test('has the Prepared Spells column of the Bard, Cleric and Druid tables', () => {
  expect(row(FULL_PREPARED)).toEqual([4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22]);
});

test('has the Prepared Spells column of the Paladin and Ranger tables', () => {
  expect(row(HALF_PREPARED)).toEqual([2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15]);
});
