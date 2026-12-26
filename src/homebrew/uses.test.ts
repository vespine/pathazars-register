import { expect, test } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import type { ClassDef, Subclass } from '../rules/types';
import { copyOf, newHomebrew, type Homebrew } from './model';
import { missingFrom, neededBy, usersOf, withClasses } from './uses';

const classOf = (change: Partial<ClassDef> = {}): Homebrew => {
  const h = newHomebrew('class');
  return { ...h, kind: 'class', item: { ...(h.item as ClassDef), ...change } };
};
const subclassOf = (classId: string): Homebrew => {
  const h = newHomebrew('subclass');
  return { ...h, kind: 'subclass', item: { ...(h.item as Subclass), classId } };
};
const character = (change: Partial<Character>): Character => ({ ...newCharacter(), ...change });

const species = newHomebrew('species');
const background = newHomebrew('background');
const unused = newHomebrew('species');
const tollKeeper = classOf();
const collector = subclassOf(tollKeeper.id);
const copy = copyOf('class', tollKeeper.item);
const all = [unused, collector, tollKeeper, copy, background, species];

test('a character needs its species, background and class, and nothing it does not use', () => {
  const c = character({ speciesId: species.id, backgroundId: background.id, classId: tollKeeper.id });
  expect(neededBy([c], all)).toEqual([tollKeeper, background, species]);
  expect(neededBy([character({ speciesId: 'dwarf' })], all)).toEqual([]);
  expect(neededBy([], all)).toEqual([]);
});

test('a homebrew subclass brings its homebrew class', () => {
  const c = character({ classId: tollKeeper.id, choices: { [`${tollKeeper.id}:path`]: [collector.id] } });
  expect(neededBy([c], all)).toEqual([collector, tollKeeper]);
});

test('a subclass picked through a copy of its class brings both classes', () => {
  const c = character({ classId: copy.id, choices: { [`${copy.id}:path`]: [collector.id] } });
  expect(neededBy([c], all)).toEqual([collector, tollKeeper, copy]);
});

test('a homebrew subclass of a built-in class is found', () => {
  const sub = subclassOf('barbarian');
  const c = character({ classId: 'barbarian', choices: { 'barbarian:subclass': [sub.id] } });
  expect(neededBy([c], [...all, sub])).toEqual([sub]);
  expect(usersOf(sub.id, [c])).toEqual([c]);
});

test('users are the characters that have it now, not those that once did', () => {
  const now = character({ classId: tollKeeper.id, choices: { [`${tollKeeper.id}:path`]: [collector.id] } });
  const before = character({ classId: 'barbarian', choices: now.choices });
  expect(usersOf(collector.id, [now, before])).toEqual([now]);
  expect(usersOf(tollKeeper.id, [now, before])).toEqual([now]);
  expect(usersOf(species.id, [now, before])).toEqual([]);
});

test('a subclass on its own brings its class after it', () => {
  expect(withClasses([collector], all)).toEqual([collector, tollKeeper]);
  expect(withClasses([collector, tollKeeper], all)).toEqual([collector, tollKeeper]);
  expect(withClasses([species], all)).toEqual([species]);
});

test('missing homebrew is noticed, whichever part it is', () => {
  const c = character({ speciesId: species.id, classId: 'barbarian', choices: { 'barbarian:subclass': [collector.id] } });
  expect(missingFrom([species, collector], c)).toBe(false);
  expect(missingFrom([species], c)).toBe(true);
  expect(missingFrom([collector], c)).toBe(true);
  expect(missingFrom([], character({ speciesId: 'dwarf', choices: { 'dwarf:skill': ['athletics'] } }))).toBe(false);
});
