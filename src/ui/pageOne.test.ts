import { expect, test } from 'vitest';
import { fitOnPageOne, linesOf, lostToWorn } from './pageOne';

test('everything stays on page 1 when it fits', () => {
  expect(fitOnPageOne([[5, 5], [], [5, 40]], 0)).toEqual([2, 0, 2]);
});

test('only what does not fit moves to the next page', () => {
  expect(fitOnPageOne([[5, 5], [5], [5, 300]], 0)).toEqual([2, 1, 1]);
  expect(fitOnPageOne([[300], [5], [5]], 0)).toEqual([0, 1, 1]);
  // Sections that fit whole need no line to say there is more.
  expect(fitOnPageOne([[30], [30], [30, 300]], 0)).toEqual([1, 1, 1]);
});

test('long names at the top leave less room', () => {
  expect(fitOnPageOne([[50, 50]], 0)).toEqual([2]);
  expect(fitOnPageOne([[50, 50]], 40)).toEqual([1]);
});

test('text takes more lines when it is longer, even without spaces', () => {
  expect(linesOf('Rope')).toBe(1);
  expect(linesOf('rope '.repeat(100))).toBeGreaterThan(4);
  expect(linesOf('W'.repeat(200))).toBeGreaterThan(5);
});

test('items can get room in turns, so that some wait for others of a later section', () => {
  const turns = [{ section: 0, upTo: 1 }, { section: 1, upTo: 1 }, { section: 0, upTo: 2 }, { section: 1, upTo: 1 }];
  expect(fitOnPageOne([[10, 60], [40]], 0, 0, turns)).toEqual([1, 1]);
  expect(fitOnPageOne([[10, 60], [40]], 0)).toEqual([2, 0]);
  // With room for all, the turns change nothing.
  expect(fitOnPageOne([[10, 20], [30]], 0, 0, turns)).toEqual([2, 1]);
});

test('a heading printed over a section with no items takes room too', () => {
  expect(fitOnPageOne([[54, 54], []], 0)).toEqual([2, 0]);
  expect(fitOnPageOne([[54, 54], []], 0, 1)).toEqual([1, 0]);
});

test('armour worn that takes a second line leaves less room', () => {
  expect(lostToWorn('Hide Armor, Shield')).toBe(0);
  expect(lostToWorn('Half Plate Armor (not trained) (Disadvantage on Stealth), Shield (not trained)')).toBeCloseTo(4.8);
});
