import { expect, test } from 'vitest';
import { builtIn } from '../../content';
import type { Tracker } from '../../rules/types';
import { HOW_OFTEN, howOftenOf, trackerFor, withLimit } from './howOften';

const trackerOf = (speciesId: string, id: string) =>
  builtIn.species.find((s) => s.id === speciesId)!.features.find((f) => f.id === id)!.tracker!;

test('each answer is read back from what it makes', () => {
  for (const { id } of HOW_OFTEN) expect(howOftenOf(trackerFor(id))).toBe(id);
});

test('the included traits that the answers name have those limits', () => {
  expect(howOftenOf(trackerOf('dragonborn', 'breath-weapon'))).toBe('few');
  expect(howOftenOf(trackerOf('orc', 'relentless-endurance'))).toBe('once');
});

test('the form’s way of writing the Proficiency Bonus counts too', () => {
  expect(howOftenOf({ ...trackerFor('few')!, max: { proficiencyBonus: true } })).toBe('few');
});

test('anything else is none of them', () => {
  const few = trackerFor('few')!;
  const others: Tracker[] = [
    trackerOf('orc', 'adrenaline-rush'),
    { ...few, max: 3 },
    { ...few, max: { byLevel: { 1: 1 } } },
    { ...few, longRest: 1 },
    { ...few, note: 'Only at night.' },
    { ...few, mode: 'counter', max: null },
  ];
  for (const other of others) expect(howOftenOf(other)).toBeNull();
});

test('a limit is put on, changed and taken off, and nothing else changes', () => {
  const trait = { id: 'a', name: 'Fire Punch', level: 1, text: 'You deal 2d6 Fire damage.' };
  const few = withLimit(trait, 'few');
  expect(howOftenOf(few.tracker)).toBe('few');
  const once = withLimit(few, 'once');
  expect(once.tracker).toEqual({ ...few.tracker, max: 1 });
  expect(withLimit(once, 'always')).toEqual(trait);
  expect(Object.keys(withLimit(once, 'always'))).not.toContain('tracker');
});
