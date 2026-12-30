import { expect, test } from 'vitest';
import { newCharacter } from '../character/model';
import { newHomebrew } from '../homebrew/model';
import type { Loaded } from '../storage/db';
import { soggyBottom } from '../test/monsters';
import { pictureOf } from '../test/pictures';
import { changedSince } from './backupReminder';

const LAST = '2026-03-01T00:00:00.000Z';
const BEFORE = '2026-02-01T00:00:00.000Z';
const AFTER = '2026-04-01T00:00:00.000Z';

const loaded = (characters: string[], homebrew: string[]): Loaded => ({
  characters: characters.map((updatedAt) => ({ ...newCharacter(), updatedAt })),
  homebrew: homebrew.map((updatedAt) => ({ ...newHomebrew('species'), updatedAt })),
  unreadable: [],
  gone: [],
  unreadableHomebrew: [],
  goneHomebrew: [],
  homebrewFailed: false,
  monsters: [], unreadableMonsters: [], goneMonsters: [], monstersFailed: false,
});

test('nothing changed since the last full backup', () => {
  expect(changedSince(LAST, loaded([BEFORE], [LAST]))).toBe(0);
});

test('some characters and homebrew changed since then', () => {
  expect(changedSince(LAST, loaded([AFTER, BEFORE], [BEFORE, AFTER]))).toBe(2);
});

test('all of them changed since then', () => {
  expect(changedSince(LAST, loaded([AFTER], [AFTER, AFTER]))).toBe(3);
});

test('with no full backup yet, everything counts', () => {
  expect(changedSince(null, loaded([BEFORE, AFTER], [BEFORE]))).toBe(3);
  expect(changedSince(null, loaded([], []))).toBe(0);
});

test('what was loaded from a file counts however old, once each, and only if still stored', () => {
  const all = loaded([BEFORE, AFTER], [BEFORE]);
  const ids = [...all.characters, ...all.homebrew].map((record) => record.id);
  expect(changedSince(LAST, all, [...ids, 'deleted since'])).toBe(3);
  expect(changedSince(LAST, loaded([], []), ['deleted since'])).toBe(0);
});

test('a picture changed since counts its character, once', () => {
  const all = loaded([BEFORE, AFTER, BEFORE], []);
  const [first, second, third] = all.characters.map((c) => c.id) as [string, string, string];
  const pictures = new Map([[first, pictureOf(1, AFTER)], [second, pictureOf(2, AFTER)], [third, pictureOf(3, BEFORE)]]);
  expect(changedSince(LAST, all, [], pictures)).toBe(2);
  expect(changedSince(LAST, loaded([], []), [], pictures)).toBe(0);
});

test('monsters count too, for themselves, their picture or being loaded, once each', () => {
  const all: Loaded = {
    ...loaded([BEFORE], []),
    monsters: ['mon-a', 'mon-b', 'mon-c', 'mon-d'].map((id) => soggyBottom({ id, updatedAt: id === 'mon-a' ? AFTER : BEFORE })),
  };
  const pictures = new Map([['mon-a', pictureOf(1, AFTER)], ['mon-b', pictureOf(1, AFTER)]]);
  expect(changedSince(LAST, all, ['mon-c'], pictures)).toBe(3);
  expect(changedSince(null, all)).toBe(5);
});
