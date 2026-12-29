// Checks run on every included item, so that a new or changed one is proved without a test of its own.
import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { copyOf } from '../homebrew/model';
import { maxEach } from '../rules/choices';
import { derive, type ActiveChoice, type Sheet } from '../rules/derive';
import { allowedSpells, highestSlot } from '../rules/spells';
import { valueAt, type Background, type Choice, type ContentItem, type Library, type Subclass } from '../rules/types';
import { buildLibrary, builtIn, MAX_LEVEL } from './index';

const { species, classes, subclasses, backgrounds, armor, skills, common } = builtIn;
const items: ContentItem[] = [...species, ...classes, ...subclasses, ...backgrounds];
const skillIds = skills.map((s) => s.id);

/** With those of their options. */
const withNested = (choices: Choice[]): Choice[] =>
  choices.flatMap((c) => [c, ...withNested(c.options.flatMap((o) => o.choices ?? []))]);
const allChoices = (item: ContentItem) =>
  withNested([...item.choices, ...item.features.flatMap((f) => f.choices ?? [])]);

const repeated = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i);

test('no id is used twice', () => {
  // A character's keys start with an item's id, whatever its kind, or with `common`.
  expect(repeated(['common', ...items.map((i) => i.id)]), 'item ids').toEqual([]);
  expect(repeated(armor.map((a) => a.id)), 'armour ids').toEqual([]);
  expect(repeated(skillIds), 'skill ids').toEqual([]);
  expect(repeated(common.map((c) => c.id)), 'common choice ids').toEqual([]);
});

describe.each(items.map((item) => [item.id, item] as const))('%s', (id, item) => {
  const choices = allChoices(item);
  const options = choices.flatMap((c) => c.options);

  test('is 5.5e SRD content', () => {
    expect(item, id).toMatchObject({ edition: '5.5e', source: 'srd' });
  });

  test('has unique ids', () => {
    expect(repeated(item.features.map((f) => f.id)), `${id} feature ids`).toEqual([]);
    expect(repeated(item.features.flatMap((f) => (f.tracker ? [f.tracker.id] : []))), `${id} tracker ids`).toEqual([]);
    // Choices of the item and its features share their keys. Those inside an option have their own.
    const top = [...item.choices, ...item.features.flatMap((f) => f.choices ?? [])];
    expect(repeated(top.map((c) => c.id)), `${id} choice ids`).toEqual([]);
    for (const o of options) {
      expect(repeated((o.choices ?? []).map((c) => c.id)), `${id} option ${o.id} choice ids`).toEqual([]);
    }
    for (const c of choices) expect(repeated(c.options.map((o) => o.id)), `${id} choice ${c.id} option ids`).toEqual([]);
  });

  test('names everything', () => {
    expect(item.name.trim(), `${id} name`).not.toBe('');
    for (const f of item.features) expect(f.name.trim(), `${id} feature ${f.id} name`).not.toBe('');
    for (const c of choices) {
      expect(c.label.trim(), `${id} choice ${c.id} label`).not.toBe('');
      for (const o of c.options) expect(o.name.trim(), `${id} choice ${c.id} option ${o.id} name`).not.toBe('');
    }
  });

  test('names no two features alike', () => {
    expect(repeated(item.features.map((f) => f.name)), `${id} feature names`).toEqual([]);
  });

  test('gives every feature text and a level', () => {
    for (const f of item.features) {
      expect(f.text.trim(), `${id} feature ${f.id} text`).not.toBe('');
      expect(
        Number.isInteger(f.level) && f.level >= 1 && f.level <= MAX_LEVEL,
        `${id} feature ${f.id} level ${f.level}`,
      ).toBe(true);
    }
  });

  test('names only real skills', () => {
    const effects = [...item.features.flatMap((f) => f.effects ?? []), ...options.flatMap((o) => o.effects ?? [])];
    const named = [
      // Skilled offers tools too, which are effects.
      ...choices.filter((c) => c.kind === 'skill' || c.kind === 'expertise')
        .flatMap((c) => c.options.filter((o) => !o.effects).map((o) => o.id)),
      ...effects.flatMap((e) => (e.kind === 'training' ? (e.training.skills ?? []) : [])),
      ...(backgrounds.find((b) => b === item)?.skills ?? []),
    ];
    expect(named.filter((s) => !skillIds.includes(s)), `${id} skill ids`).toEqual([]);
  });
});

test.each(subclasses.map((s) => [s.id, s] as const))('%s has its tagline and introduction, for the picker', (_, { description }) => {
  const lines = (description ?? '').split('\n');
  // The introduction may have more than one paragraph.
  expect(lines.length).toBeGreaterThanOrEqual(2);
  for (const line of lines) expect(line.trim()).not.toBe('');
});

/** The classes with a spell list in the SRD. Some are in the library later than their lists are used. */
const SPELL_LISTS = ['bard', 'cleric', 'druid', 'paladin', 'ranger', 'sorcerer', 'warlock', 'wizard'];

/** Options that need one that isn't beside them, and so can never be picked. */
const needsProblems = (choices: Choice[]): string[] =>
  choices.flatMap((c) =>
    c.options
      .filter((o) => o.needs !== undefined && !c.options.some((other) => other !== o && other.id === o.needs))
      .map((o) => `${c.id} option ${o.id} needs ${o.needs}`),
  );

test.each(items.map((item) => [item.id, item] as const))('%s has options that need only their neighbours', (_, item) => {
  expect(needsProblems(allChoices(item))).toEqual([]);
});

test('the check on needs finds what is wrong', () => {
  const o = (id: string, needs?: string) => ({ id, name: id, ...(needs && { needs }) });
  const c: Choice = { id: 'tricks', label: '', kind: 'plain', count: { 1: 1 }, options: [o('a'), o('b', 'a'), o('c', 'c'), o('d', 'gone')] };
  expect(needsProblems([c])).toEqual(['tricks option c needs c', 'tricks option d needs gone']);
});

/** Spells and lists that an item names but don't exist, and spell choices that offer too few to pick from. */
function spellProblems(item: ContentItem): string[] {
  const spellIds = new Set(builtIn.spells.map((s) => s.id));
  const effects = [
    ...item.features.flatMap((f) => f.effects ?? []),
    ...allChoices(item).flatMap((c) => c.options.flatMap((o) => o.effects ?? [])),
  ];
  const filters = allChoices(item).flatMap((c) => c.spells ?? []);
  const named = [
    ...effects.flatMap((e) => (e.kind === 'spells' ? Object.values(e.spells).flat() : [])),
    ...filters.flatMap((f) => f.also ?? []),
  ];
  const lists = filters.flatMap((f) => Object.values(f.lists).flat());

  const cls = classes.find((c) => c.id === (item as Subclass).classId);
  const casters = [item, ...(cls ? [cls] : [])].flatMap(({ id, name, features }) =>
    features.flatMap((f) =>
      f.spellcasting ? [{ key: f.id, itemId: id, sourceName: name, spellcasting: f.spellcasting }] : [],
    ),
  );
  const parts = [{ level: 1, choices: item.choices }, ...item.features.map((f) => ({ level: f.level, choices: f.choices ?? [] }))];
  const tooFew = parts.flatMap(({ level: from, choices }) =>
    withNested(choices).filter((c) => c.kind === 'spell' && !c.optional).flatMap((c) => {
      const short: string[] = [];
      for (let level = from; level <= MAX_LEVEL; level++) {
        const reach = { level, highestSlot: highestSlot(casters, level), book: new Set<string>(), known: new Set<string>() };
        // What is in the book, or known, depends on other picks. The whole characters below prove those.
        const offered = c.spells ? allowedSpells({ ...c.spells, among: undefined }, reach, builtIn.spells).length : 0;
        if (offered < valueAt(c.count, level)) short.push(`choice ${c.id} at level ${level} offers ${offered}`);
      }
      return short;
    }),
  );
  return [
    ...named.filter((id) => !spellIds.has(id)).map((id) => `no spell ${id}`),
    ...lists.filter((id) => !SPELL_LISTS.includes(id)).map((id) => `no list ${id}`),
    ...tooFew,
  ];
}

test.each(items.map((item) => [item.id, item] as const))('%s names spells that exist, and offers enough', (_, item) => {
  expect(spellProblems(item)).toEqual([]);
});

test('every spell is on a list that exists', () => {
  expect(builtIn.spells.flatMap((s) => s.lists).filter((id) => !SPELL_LISTS.includes(id))).toEqual([]);
});

test('the spell check finds what is wrong', () => {
  const pick = (id: string, more: Partial<Choice>): Choice => ({
    id, label: id, kind: 'spell', count: { 1: 2, 5: 3 }, options: [], spells: { lists: { 1: ['bard'] }, min: 1, max: 'slots' }, ...more,
  });
  const lamplighter: ContentItem = {
    ...species[0]!,
    id: 'lamplighter',
    choices: [pick('spare', { optional: true, count: { 1: 99 } })],
    features: [
      {
        id: 'casting', name: 'Casting', level: 4, text: '',
        spellcasting: { ability: 'int', slots: { 1: {}, 5: { 1: 2 } }, restore: 'long' },
        effects: [{ kind: 'spells', spells: { 1: ['aid', 'turnip-storm'] } }],
        choices: [
          pick('learn', {}),
          pick('odd', { count: { 1: 1 }, spells: { lists: { 1: ['bard'], 9: ['lamplighter'] }, also: ['turnip-bolt'], min: 0, max: 0 } }),
          pick('none', { count: { 20: 1 }, spells: undefined }),
        ],
      },
    ],
  };
  expect(spellProblems(lamplighter)).toEqual([
    'no spell turnip-storm', 'no spell turnip-bolt', 'no list lamplighter',
    'choice learn at level 4 offers 0',
    ...Array.from({ length: 12 }, (_, i) => `choice odd at level ${i + 9} offers 0`),
    'choice none at level 20 offers 0',
  ]);
});

/** Each choice with the level from which it is asked for: that of its feature, or 1. */
const askedFrom = (choices: Choice[], from = 1) => withNested(choices).map((choice) => ({ choice, from }));

const choicesByOwner = [
  ...items.map((item) => [
    item.id, [...askedFrom(item.choices), ...item.features.flatMap((f) => askedFrom(f.choices ?? [], f.level))],
  ] as const),
  ['common', askedFrom(common)] as const,
];

test.each(choicesByOwner)('%s asks for picks that can be made', (id, choices) => {
  for (const { choice, from } of choices) {
    const { id: choiceId, kind, options } = choice;
    expect(valueAt(choice.count, MAX_LEVEL), `${id} choice ${choiceId}: picks by level ${MAX_LEVEL}`).toBeGreaterThan(0);
    // These get their options from the library and the character.
    if (kind === 'subclass' || kind === 'expertise' || kind === 'spell') continue;
    for (let level = from; level <= MAX_LEVEL; level++) {
      const count = valueAt(choice.count, level);
      expect(count, `${id} choice ${choiceId}: picks at level ${level}, more than its options allow`)
        .toBeLessThanOrEqual(
          options.filter((o) => (o.level ?? 1) <= level).reduce((sum, o) => sum + maxEach({ choice, count }, o.id), 0),
        );
    }
  }
});

test.each(subclasses.map((s) => [s.id, s.classId] as const))('%s belongs to a class that exists', (id, classId) => {
  expect(classes.map((c) => c.id), `${id} class`).toContain(classId);
});

describe.each(classes.map((c) => [c.id, c] as const))('%s', (id, cls) => {
  test('has a subclass to pick', () => {
    expect(allChoices(cls).map((c) => c.kind), `${id} choices`).toContain('subclass');
    expect(subclasses.map((s) => s.classId), `${id} subclasses`).toContain(id);
  });

  // The boon asks for the feature of that name. A Warlock casts with another, Pact Magic.
  test('offers Boon of Spell Recall if it has the Spellcasting feature, and only then', () => {
    const boons = allChoices(cls).find((c) => c.id === 'epic-boon')!.options.map((o) => o.id);
    expect(boons.includes('spell-recall')).toBe(cls.features.some((f) => f.spellcasting && f.name === 'Spellcasting'));
  });

  test('suggests the standard scores, once each', () => {
    const scores = Object.values(cls.suggestedScores ?? {}).sort((a, b) => b - a);
    expect(scores, `${id} suggestedScores`).toEqual([15, 14, 13, 12, 10, 8]);
  });
});

// Whole characters: every species, class and background together.

// A copy of the first species and class, so that there is always another one to switch to.
const switching = buildLibrary([copyOf('species', species[0]!), copyOf('class', classes[0]!)]);
const nextAfter = <T extends { id: string }>(list: T[], id: string): T =>
  list[(list.findIndex((x) => x.id === id) + 1) % list.length]!;

/** Spells that choices which would take each other's are to leave alone. A spell can be in the book and prepared too. */
interface Leave {
  ids: string[];
  book: Choice['book'];
}

/** The first available options, as many as the choice has left to pick. One that can be repeated is picked once. */
function nextOptions(a: ActiveChoice, leave?: Leave): string[] {
  const left = a.count - a.chosen.length;
  const next: string[] = [];
  // A mark on a spell he knows doesn't take it.
  const takes = a.choice.kind === 'spell' && a.choice.spells?.among !== 'known';
  for (const { id } of a.choice.options) {
    if (next.length >= left) break;
    if (a.unavailable.includes(id) || (takes && a.choice.book === leave?.book && leave?.ids.includes(id))) continue;
    // More would each ask for a cantrip of its own, say, which he may not have.
    const most = a.choice.kind === 'abilityBoost' ? maxEach(a, id) : 1;
    const more = most - a.chosen.filter((p) => p === id).length;
    next.push(...Array<string>(Math.max(0, Math.min(more, left - next.length))).fill(id));
  }
  return next;
}

/**
 * Finishes every choice that `mine` allows with the first available options. Where two choices take the
 * same one, only the first keeps it, so the other picks again. Optional ones are left alone, as they are never asked for. `leave` is spells that are not to be picked.
 */
function pickEverything(c: Character, lib: Library, mine: (key: string) => boolean = () => true, leave?: Leave): Character {
  // Far more rounds than it takes, in case two choices keep undoing each other.
  for (let i = 0; i < 50; i++) {
    const picks = derive(c, lib).choices.flatMap((a): [string, string[]][] => {
      const next = mine(a.key) && !a.choice.optional ? nextOptions(a, leave) : [];
      return next.length > 0 ? [[a.key, [...a.chosen, ...next]]] : [];
    });
    if (picks.length === 0) break;
    c = { ...c, choices: { ...c.choices, ...Object.fromEntries(picks) } };
  }
  return c;
}

const notANumber = (value: unknown, path: string): string[] => {
  if (typeof value === 'number') return Number.isNaN(value) ? [path] : [];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) => notANumber(inner, `${path}.${key}`));
};

function expectSound(sheet: Sheet, who: string) {
  expect(notANumber(sheet, 'sheet'), `${who}: not a number`).toEqual([]);
  // A uses tracker with a maximum of 0 is left off the sheet, so look for the ones that should be there.
  const unusable = sheet.features.filter(
    ({ feature, tracker }) => feature.tracker && !(tracker && (tracker.max === null || tracker.max > 0)),
  );
  expect(unusable.map((f) => f.key), `${who}: trackers with no uses`).toEqual([]);
}

const combinations = species.flatMap((s) =>
  classes.flatMap((cls) => backgrounds.map((b) => [s.id, cls.id, b.id] as const)),
);

test.each(combinations)('%s %s %s works at every level', (speciesId, classId, backgroundId) => {
  const cls = classes.find((c) => c.id === classId)!;
  const subclassChoice = allChoices(cls).find((c) => c.kind === 'subclass')!;

  for (const subclass of subclasses.filter((s) => s.classId === classId)) {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const who = `${speciesId} ${classId} (${subclass.id}) ${backgroundId}, level ${level}`;
      const blank: Character = {
        ...newCharacter(), level, speciesId, classId, backgroundId, baseScores: { ...cls.suggestedScores! },
      };
      expectSound(derive(blank, builtIn), `${who}, nothing picked`);

      const filled = pickEverything(
        { ...blank, choices: { [`${classId}:${subclassChoice.id}`]: [subclass.id] } },
        builtIn,
      );
      const sheet = derive(filled, builtIn);
      expectSound(sheet, `${who}, all picked`);
      expect(sheet.holes.map((h) => h.id), `${who}: choices that can't be finished`).toEqual(['name']);

      const switches = [
        { speciesId: nextAfter(switching.species, speciesId).id },
        { classId: nextAfter(switching.classes, classId).id },
      ];
      for (const change of switches) {
        const otherId = Object.values(change)[0]!;
        const switched = { ...filled, ...change };
        const counted = derive(switched, switching).choices.filter((a) => a.key.startsWith(`${otherId}:`));
        expect(counted.flatMap((a) => a.chosen), `${who}: picks that count for ${otherId}`).toEqual([]);
        // Only what the other one asks for is picked, as he would.
        const played = pickEverything(switched, switching, (key) => !(key in filled.choices));
        const back = { ...played, speciesId, classId };
        expect(derive(back, switching), `${who}: after switching to ${otherId} and back`).toEqual(sheet);
      }
    }
  }
});

// Every option of every choice, once each. Not in combination, so that it stays quick.

/** A choice of an item, with the picks that have to be made before it is offered. */
interface Reachable {
  key: string;
  first: Character['choices'];
}

const reachable = (itemId: string, choices: Choice[], prefix = '', first: Character['choices'] = {}): Reachable[] =>
  choices.flatMap((c) => {
    const key = `${prefix}${c.id}`;
    return [
      { key: `${itemId}:${key}`, first },
      ...c.options.flatMap((o) =>
        reachable(itemId, o.choices ?? [], `${key}/${o.id}/`, { ...first, [`${itemId}:${key}`]: [o.id] }),
      ),
    ];
  });

/**
 * Characters of the highest level who have the item, with each thing that can go with it, and with no
 * background, whose skills may be the very ones an option offers. Each is followed by himself a level
 * before, as a level 20 feature may give what an option offers.
 */
function havers(item: ContentItem): Character[] {
  const subclass = subclasses.find((s) => s === item);
  const own = <T extends ContentItem>(list: T[]): T[] => (list.includes(item as T) ? [item as T] : list);
  const ownClasses = subclass ? classes.filter((c) => c.id === subclass.classId) : own(classes);
  const highest = own(species).flatMap((s) =>
    ownClasses.flatMap((cls) =>
      [...own(backgrounds).map((b) => b.id), ...(backgrounds.includes(item as Background) ? [] : [null])].map((b) => {
        const sub = subclass ?? subclasses.find((x) => x.classId === cls.id)!;
        const subclassChoice = allChoices(cls).find((c) => c.kind === 'subclass')!;
        return {
          ...newCharacter(), level: MAX_LEVEL, speciesId: s.id, classId: cls.id, backgroundId: b,
          baseScores: { ...cls.suggestedScores! },
          choices: { [`${cls.id}:${subclassChoice.id}`]: [sub.id] },
        };
      }),
    ),
  );
  return highest.flatMap((c) => [c, { ...c, level: MAX_LEVEL - 1 }]);
}

/** An option after those of the same choice that it needs. */
function withNeeded(choice: Choice, id: string): string[] {
  const needs = choice.options.find((o) => o.id === id)?.needs;
  return needs === undefined ? [id] : [...withNeeded(choice, needs), id];
}

/** The picks of a finished character with these first in their choice, and in no other of the kind, which could take them away. */
function swappedIn(c: Character, { key, choice }: ActiveChoice, optionIds: string[]): Character['choices'] {
  const marks = choice.spells?.among === 'known';
  // A mark on a spell he knows takes it from no other choice, but needs it to stay there.
  const alike = derive(c, builtIn).choices.filter((a) =>
    marks ? a.key === key : a.choice.kind === choice.kind && a.choice.book === choice.book && a.choice.spells?.among !== 'known',
  );
  const others = alike.map((a) => [a.key, a.chosen.filter((id) => !optionIds.includes(id))] as const);
  const rest = { ...c.choices, ...Object.fromEntries(others) };
  const first = [...new Set(optionIds.flatMap((id) => withNeeded(choice, id)))];
  return { ...rest, [key]: [...first, ...(rest[key] ?? []).filter((id) => !first.includes(id))] };
}

/** The spells that something gives a character outright, so that he can pick them nowhere. */
const givenTo = ({ spells, choices }: Sheet): string[] =>
  spells.filter((s) => s.always && !choices.some((a) => s.key === `${a.key}/${s.spell.id}`)).map((s) => s.spell.id);

const inGroups = <T>(list: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

test.each(items.map((item) => [item.id, item] as const))('%s works with any one of its options', (id, item) => {
  const characters = havers(item);
  const top = [...item.choices, ...item.features.flatMap((f) => f.choices ?? [])];
  for (const { key, first } of reachable(id, top)) {
    const withFirst = (c: Character): Character => ({ ...c, choices: { ...c.choices, ...first } });
    const offeredTo = (c: Character) =>
      derive(pickEverything(withFirst(c), builtIn), builtIn).choices.find((a) => a.key === key);
    // An expertise or subclass choice gets its options from the character. One of a feat isn't there when
    // his background gives the same feat.
    let offered: ActiveChoice | undefined;
    for (const c of characters) offered ??= offeredTo(c);
    expect(offered?.choice.options.length, `${key}: offered`).toBeGreaterThan(0);
    const { choice: { kind, options, book, optional }, count } = offered!;
    // There are hundreds of spells, so as many as he can have are picked together. But an optional choice
    // may have room for so many that they leave others with none.
    const size = kind !== 'spell' ? 1 : optional ? Math.min(count, 20) : count;

    let left = options.map((o) => o.id);
    // Such as those of his domain, which he has already at the first level that offers them.
    let alwaysGiven = kind === 'spell' ? left : [];
    // What goes with the item may grant the very thing an option offers, so those left over are tried with another.
    for (const character of characters) {
      if (left.length === 0) break;
      const finished = pickEverything(withFirst(character), builtIn);
      const given = givenTo(derive(finished, builtIn));
      alwaysGiven = alwaysGiven.filter((o) => given.includes(o));
      const taken = new Set<string>();
      for (const group of inGroups(left, size)) {
        const swapped = { ...finished, choices: swappedIn(finished, offered!, group) };
        const sheet = derive(pickEverything(swapped, builtIn, undefined, { ids: group, book }), builtIn);
        const chosen = sheet.choices.find((a) => a.key === key)?.chosen ?? [];
        const now = group.filter((o) => chosen.includes(o));
        if (now.length === 0) continue;
        now.forEach((o) => taken.add(o));
        const who = `${key} = ${now.join(', ')}`;
        expectSound(sheet, who);
        const unfinished = character.backgroundId === null ? ['name', 'background'] : ['name'];
        expect(sheet.holes.map((h) => h.id), `${who}: choices that can't be finished`).toEqual(unfinished);
      }
      left = left.filter((o) => !taken.has(o));
    }
    expect(left.filter((o) => !alwaysGiven.includes(o)), `${key}: can never be taken`).toEqual([]);
  }
});

test('only a text that never says “prepared” of a spell leaves it unprepared', () => {
  const parts = items.flatMap((item) => [
    ...item.features,
    ...[...item.choices, ...item.features.flatMap((f) => f.choices ?? [])].flatMap((c) => c.options),
  ]);
  const unprepared = parts.filter((p) => p.effects?.some((e) => e.kind === 'spells' && e.onlyFree));
  expect(unprepared.map((p) => p.id)).toEqual(['gift-of-the-depths']);
  for (const p of unprepared) expect(p.text, p.id).not.toMatch(/prepared/);
});

test('a value that the text says grows with level grows on the sheet too', () => {
  // As in "at levels 5 (2d10), 11 (3d10), and 17 (4d10)".
  const steps = items.flatMap((item) =>
    item.features.flatMap(({ name, text, column }) =>
      column ? [...text.matchAll(/(\d+) \((\d+d\d+)\)/g)].map((m) => [`${item.name}: ${name}`, column.values[Number(m[1])], m[2]]) : [],
    ),
  );
  expect(steps.length).toBeGreaterThan(0);
  for (const [who, shown, written] of steps) expect(shown, who as string).toBe(written);
});
