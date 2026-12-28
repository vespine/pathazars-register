import { expect, test } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { builtIn } from '../content';
import { byId } from '../content/testHelpers';
import type { ClassDef, Subclass } from '../rules/types';
import { copyOf, newHomebrew, type Homebrew } from './model';
import { lacksClass, missingFrom, neededBy, subclassesOf, usersOf, withClasses } from './uses';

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

test('an old subclass kept behind a newer pick is brought along, but not missed', () => {
  const c = character({ classId: 'rogue', choices: { 'rogue:subclass': ['thief', collector.id] } });
  expect(neededBy([c], all)).toEqual([collector, tollKeeper]);
  expect(missingFrom([], c)).toBe(false);
  expect(missingFrom([], { ...c, choices: { 'rogue:subclass': [collector.id] } })).toBe(true);
});

test('one that is gone is not missed once another counts, even if it was picked first', () => {
  const picked = (...picks: string[]) => character({ classId: 'rogue', choices: { 'rogue:subclass': picks } });
  expect(missingFrom([], picked(collector.id, 'thief'))).toBe(false);
  expect(missingFrom([], picked(collector.id))).toBe(true);
  expect(missingFrom([], picked())).toBe(false);
  // The one that counts has lost its class.
  expect(missingFrom([collector], picked('hb-gone', collector.id))).toBe(true);
});

test('a pick taken back is neither used nor missed, and doesn’t stand in for one that is', () => {
  const picked = (...picks: string[]) => character({ classId: 'rogue', choices: { 'rogue:subclass': picks } });
  const back = `taken-back:${collector.id}`;
  expect(neededBy([picked(back)], all)).toEqual([]);
  expect(missingFrom([], picked(back))).toBe(false);
  expect(missingFrom([], picked(back, 'thief'))).toBe(false);
  expect(missingFrom([], picked('taken-back:thief', collector.id))).toBe(true);
});

test('a homebrew subclass brings its homebrew class', () => {
  const c = character({ classId: tollKeeper.id, choices: { [`${tollKeeper.id}:path`]: [collector.id] } });
  expect(neededBy([c], all)).toEqual([collector, tollKeeper]);
});

test('a subclass picked through a copy of its class brings both classes', () => {
  const c = character({ classId: copy.id, choices: { [`${copy.id}:path`]: [collector.id] } });
  expect(neededBy([c], all)).toEqual([collector, tollKeeper, copy]);
});

test('a copy of an included class needs no more than itself for an included subclass', () => {
  const rogue = copyOf('class', byId(builtIn.classes, 'rogue'));
  const c = character({ classId: rogue.id, choices: { [`${rogue.id}:subclass`]: ['thief'] } });
  expect(neededBy([c], [...all, rogue])).toEqual([rogue]);
  expect(missingFrom([rogue], c)).toBe(false);
});

test('the subclasses of a class are those that belong to it, not those it only offers', () => {
  expect(subclassesOf(tollKeeper.id, all)).toEqual([collector]);
  expect(subclassesOf(copy.id, all)).toEqual([]);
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

test("a picked subclass whose own homebrew class is missing is noticed", () => {
  const c = character({ classId: copy.id, choices: { [`${copy.id}:path`]: [collector.id] } });
  expect(missingFrom([copy, collector, tollKeeper], c)).toBe(false);
  expect(missingFrom([copy, collector], c)).toBe(true);
  // One it has not picked doesn't matter.
  expect(missingFrom([copy, collector], character({ classId: copy.id }))).toBe(false);
  expect(lacksClass([], subclassOf(''))).toBe(false);
  expect(lacksClass([], subclassOf('barbarian'))).toBe(false);
});

test('missing homebrew is noticed, whichever part it is', () => {
  const sub = subclassOf('barbarian');
  const c = character({ speciesId: species.id, classId: 'barbarian', choices: { 'barbarian:subclass': [sub.id] } });
  expect(missingFrom([species, sub], c)).toBe(false);
  expect(missingFrom([species], c)).toBe(true);
  expect(missingFrom([sub], c)).toBe(true);
  expect(missingFrom([], character({ speciesId: 'dwarf', choices: { 'dwarf:skill': ['athletics'] } }))).toBe(false);
});
