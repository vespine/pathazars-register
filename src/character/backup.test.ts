import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildLibrary } from '../content';
import { copyOf, newHomebrew, type Homebrew } from '../homebrew/model';
import { neededBy } from '../homebrew/uses';
import { derive } from '../rules/derive';
import type { ClassDef, Species, Subclass } from '../rules/types';
import { clatterjaw, soggyBottom } from '../test/monsters';
import { findClashes, makeBackup, mergeImport, readBackup, type Contents } from './backup';
import { newCharacter, type Character } from './model';
import { toFile, type Picture } from './picture';
import { jpegOf, pictureOf } from '../test/pictures';

const NOT_A_BACKUP = "This isn't a Pathazar backup file. Nothing was changed.";
const NEWER =
  'This backup came from a newer version of the app. Update the app, then try again. Nothing was changed.';
const DAMAGED = "This backup is damaged and can't be read. Nothing was changed.";
const TOO_BIG = 'This file is too big to be a Pathazar backup. Nothing was changed.';

const NOW = new Date(2026, 11, 26, 12, 0);

const named = (name: string, id: string = crypto.randomUUID()): Character => ({
  ...newCharacter(),
  id,
  name,
});

const only = (...characters: Character[]): Contents => ({ characters, homebrew: [], monsters: [], pictures: new Map() });
const brew = (...homebrew: Homebrew[]): Contents => ({ characters: [], homebrew, monsters: [], pictures: new Map() });

const turnipfolk = (change: Partial<Species> = {}, id = 'hb-turnip'): Homebrew => ({
  ...newHomebrew('species'),
  id,
  kind: 'species',
  item: { ...(newHomebrew('species').item as Species), name: 'Turnipfolk', ...change, id },
});
const tollKeeper = (change: Partial<ClassDef> = {}, id = 'hb-toll'): Homebrew => ({
  ...newHomebrew('class'),
  id,
  kind: 'class',
  item: {
    ...(newHomebrew('class').item as ClassDef),
    name: 'Toll Keeper',
    choices: [{ id: 'path', label: 'Path', count: { 1: 1 }, kind: 'subclass', options: [] }],
    ...change,
    id,
  },
});
const collector = (change: Partial<Subclass> = {}, id = 'hb-collector'): Homebrew => ({
  ...newHomebrew('subclass'),
  id,
  kind: 'subclass',
  item: { ...(newHomebrew('subclass').item as Subclass), name: 'Collector', classId: 'hb-toll', ...change, id },
});

const file = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 'pathazar-backup',
    version: 2,
    exportedAt: NOW.toISOString(),
    characters: [],
    homebrew: [],
    ...over,
  });

const refused = (message: string) => ({ ok: false, message });

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('makeBackup', () => {
  it('writes text that reads back as the same characters', () => {
    const full = named('Brunna');
    full.level = 5;
    full.choices['barbarian:skills'] = ['athletics', 'perception'];
    full.trackersUsed['barbarian:rage'] = 2;
    full.currentHp = 7;
    const cs = [full, newCharacter()];
    expect(readBackup(makeBackup(only(...cs), NOW, 'all').text)).toEqual({ ok: true, characters: cs, homebrew: [], monsters: [], pictures: new Map() });
  });

  it('writes the backup file format, indented by two spaces', () => {
    const { text } = makeBackup(only(), NOW, 'all');
    expect(text).toBe(JSON.stringify(JSON.parse(text), null, 2));
    expect(JSON.parse(text)).toEqual({
      format: 'pathazar-backup',
      version: 2,
      exportedAt: NOW.toISOString(),
      characters: [],
      homebrew: [],
    });
  });

  it('names a backup of everything by date, even with only one character', () => {
    expect(makeBackup(only(named('Brunna')), NOW, 'all').filename).toBe(
      'pathazar-backup-2026-12-26.pathazar.json',
    );
  });

  it.each([
    ['Brunna Ironfist', 'brunna-ironfist'],
    ['  ¡Brunna! (the 2nd) ', 'brunna-the-2nd'],
    ['Éowyn Brontë', 'eowyn-bronte'],
    ['../../etc/passwd', 'etc-passwd'],
    ['', 'character'],
    ['???', 'character'],
    ['a'.repeat(60), 'a'.repeat(40)],
    [`${'a'.repeat(39)} bcd`, 'a'.repeat(39)],
    [`--${'a'.repeat(45)}`, 'a'.repeat(40)],
  ])('names a single character %j as %s', (name, slug) => {
    expect(makeBackup(only(named(name)), NOW, 'one').filename).toBe(`${slug}-2026-12-26.pathazar.json`);
  });

  it.each([
    ['by its name', turnipfolk(), 'turnipfolk'],
    ['by its kind if it has no name', turnipfolk({ name: ' ' }), 'species'],
  ])('names a homebrew item posted alone %s', (_, h, slug) => {
    expect(makeBackup(brew(h), NOW, 'one').filename).toBe(`${slug}-2026-12-26.pathazar.json`);
  });

  it('writes homebrew that reads back the same, used or not', () => {
    const contents = { characters: [named('Brunna')], homebrew: [turnipfolk(), tollKeeper(), collector()], monsters: [], pictures: new Map() };
    expect(readBackup(makeBackup(contents, NOW, 'all').text)).toEqual({ ok: true, ...contents });
  });

  it("uses the device's local date, not the UTC one", () => {
    vi.stubEnv('TZ', 'Pacific/Auckland');
    const lateOnThe4thUtc = new Date('2027-01-04T20:00:00.000Z');
    expect(makeBackup(only(), lateOnThe4thUtc, 'all').filename).toBe(
      'pathazar-backup-2027-01-05.pathazar.json',
    );
  });
});

describe('readBackup', () => {
  it.each([
    '',
    '{',
    '{}',
    'null',
    '[]',
    '"pathazar-backup"',
    '{"format":"other-app","version":1,"characters":[]}',
    '['.repeat(100_000) + ']'.repeat(100_000),
    '['.repeat(100_000),
  ])('says %#: not a Pathazar backup', (text) => {
    expect(readBackup(text)).toEqual(refused(NOT_A_BACKUP));
  });

  it('accepts an empty backup, with or without a byte-order mark', () => {
    expect(readBackup(file())).toEqual({ ok: true, characters: [], homebrew: [], monsters: [], pictures: new Map() });
    expect(readBackup(`\uFEFF${file()}`)).toEqual({ ok: true, characters: [], homebrew: [], monsters: [], pictures: new Map() });
  });

  it('still loads a version 1 file', () => {
    const c = named('Brunna');
    expect(readBackup(file({ version: 1, characters: [c] }))).toEqual({ ok: true, characters: [c], homebrew: [], monsters: [], pictures: new Map() });
  });

  it('keeps HTML in a homebrew name as plain text', () => {
    const h = turnipfolk({ name: '<img src=x onerror=alert(1)>' });
    expect(readBackup(file({ homebrew: [h] }))).toEqual({ ok: true, characters: [], homebrew: [h], monsters: [], pictures: new Map() });
  });

  it.each<[string, Record<string, unknown>]>([
    ['version 5', { version: 5 }],
    ['version 5 with a changed shape', { version: 5, characters: {}, homebrew: undefined }],
    ['a newer character', { characters: [{ ...newCharacter(), schemaVersion: 2 }] }],
    [
      'a newer character after a damaged one',
      { characters: [{}, { ...newCharacter(), schemaVersion: 2 }] },
    ],
    ['newer homebrew', { homebrew: [{ ...newHomebrew('species'), schemaVersion: 4 }] }],
    [
      'newer homebrew beside a damaged character',
      { homebrew: [{ ...newHomebrew('species'), schemaVersion: 4 }], characters: [{}] },
    ],
  ])('calls %s newer', (_, over) => {
    expect(readBackup(file(over))).toEqual(refused(NEWER));
  });

  it.each<[string, Record<string, unknown>]>([
    ['one damaged character among good ones', { characters: [newCharacter(), {}, newCharacter()] }],
    ['one damaged homebrew item among good ones', { homebrew: [turnipfolk(), {}] }],
    ['damaged homebrew in a version 1 file', { version: 1, homebrew: [{}] }],
    ['homebrew with enormous text', { homebrew: [turnipfolk({ description: 'x'.repeat(20_001) })] }],
    ['homebrew posing as built in', { homebrew: [turnipfolk({}, 'dwarf')] }],
    ['no version', { version: undefined }],
    ['version 0', { version: 0 }],
    ['version 1.5', { version: 1.5 }],
    ['version as text', { version: '2' }],
    ['no characters', { characters: undefined }],
    ['characters not a list', { characters: {} }],
    ['no homebrew', { homebrew: undefined }],
    ['homebrew not a list', { homebrew: {} }],
    ['no export date', { exportedAt: undefined }],
    ['a bad export date', { exportedAt: 'yesterday' }],
  ])('calls %s damaged', (_, over) => {
    expect(readBackup(file(over))).toEqual(refused(DAMAGED));
  });

  it('calls a deeply nested character damaged without throwing', () => {
    const deep = '['.repeat(100_000) + ']'.repeat(100_000);
    const text = file({ characters: ['DEEP'] }).replace('"DEEP"', deep);
    expect(readBackup(text).ok).toBe(false);
  });

  it('refuses text over 100,000,000 characters before reading it', () => {
    expect(readBackup('x'.repeat(100_000_001))).toEqual(refused(TOO_BIG));
    expect(readBackup('x'.repeat(100_000_000))).toEqual(refused(NOT_A_BACKUP));
  });

  it('keeps HTML in a name as plain text', () => {
    const c = named('<img src=x onerror=alert(1)>');
    expect(readBackup(file({ characters: [c] }))).toEqual({ ok: true, characters: [c], homebrew: [], monsters: [], pictures: new Map() });
  });
});

describe('mergeImport', () => {
  const mine = named('Mine', 'a');
  const theirs = { ...named('Theirs', 'a'), updatedAt: '2020-01-02T03:04:05.000Z' };

  it('keeps the id when replacing', () => {
    expect(mergeImport(only(mine), only(theirs), 'replace', [])).toEqual(only(theirs));
  });

  it('gives the clashing import a new id when keeping both', () => {
    const [saved, ...rest] = mergeImport(only(mine), only(theirs), 'keepBoth', []).characters;
    expect(rest).toEqual([]);
    expect(saved!.id).not.toBe('a');
    expect(saved).toEqual({ ...theirs, id: saved!.id });
  });

  it('returns only the incoming records, unchanged when nothing clashes', () => {
    const other = named('Other', 'b');
    expect(mergeImport(only(mine), only(other), 'keepBoth', [])).toEqual(only(other));
  });

  it.each(['addMissing', 'replace', 'keepBoth'] as const)(
    'never writes over a reserved id (%s)',
    (onClash) => {
      const [saved] = mergeImport(only(mine), only(theirs), onClash, ['a']).characters;
      expect(saved!.id).not.toBe('a');
    },
  );

  it.each(['addMissing', 'replace', 'keepBoth'] as const)('keeps every record of a repeated id (%s)', (onClash) => {
    const incoming = [named('First', 'b'), named('Second', 'b'), named('Third', 'b')];
    const saved = mergeImport(only(), only(...incoming), onClash, []).characters;
    expect(saved.map((c) => c.name)).toEqual(['First', 'Second', 'Third']);
    expect(saved[0]!.id).toBe('b');
    expect(new Set(saved.map((c) => c.id)).size).toBe(3);
  });

  it('never makes a new id that is existing, incoming or reserved', () => {
    const ids = ['existing', 'incoming', 'reserved', 'fresh'] as const;
    const uuid = vi.spyOn(crypto, 'randomUUID');
    for (const id of ids) uuid.mockReturnValueOnce(id as ReturnType<Crypto['randomUUID']>);
    const saved = mergeImport(
      only(named('A', 'existing')),
      only(named('B', 'existing'), named('C', 'incoming')),
      'keepBoth',
      ['reserved'],
    ).characters;
    expect(saved.map((c) => c.id)).toEqual(['fresh', 'incoming']);
  });

  it.each(['addMissing', 'replace', 'keepBoth'] as const)('leaves out a character that differs only in its dates (%s)', (onClash) => {
    const picks = { ...mine, choices: { 'dwarf:x': ['1'], 'dwarf:y': ['2'] } };
    const reordered = { ...picks, choices: { 'dwarf:y': ['2'], 'dwarf:x': ['1'] }, updatedAt: '2020-01-02T03:04:05.000Z' };
    expect(mergeImport(only(picks), only(reordered), onClash, [])).toEqual(only());
  });

  it('a repeated id loses nothing when the first replaces the one here and the second matches it', () => {
    const saved = mergeImport(only(mine), only(theirs, mine), 'replace', []).characters;
    expect(saved.map((c) => c.name)).toEqual(['Theirs', 'Mine']);
    expect(saved[0]!.id).toBe('a');
    expect(saved[1]!.id).not.toBe('a');
  });

  it('does not change its inputs', () => {
    const existing = { characters: [named('Mine', 'a')], homebrew: [tollKeeper(), collector()], monsters: [], pictures: new Map() };
    const incoming = {
      monsters: [], pictures: new Map(),
      characters: [{ ...named('One', 'a'), classId: 'hb-toll' }, named('Two', 'a')],
      homebrew: [tollKeeper({ hitDie: 10 }), collector()],
    };
    const reserved = ['a'];
    const before = structuredClone({ existing, incoming, reserved });
    mergeImport(existing, incoming, 'keepBoth', reserved);
    expect({ existing, incoming, reserved }).toEqual(before);
  });
});

describe('findClashes', () => {
  it('is what is here but differs by more than its dates', () => {
    const [mine, other, same] = [named('Mine', 'a'), named('Other', 'b'), named('Same', 'c')];
    const changedCharacter = { ...mine, level: 2 };
    const sameLater = { ...same, createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' };
    const [folk, toll] = [turnipfolk(), tollKeeper()];
    const changed = turnipfolk({ speed: 25 });
    const redated = { ...toll, updatedAt: '2020-01-01T00:00:00.000Z' };
    expect(
      findClashes(
        { characters: [mine, same], homebrew: [folk, toll], monsters: [], pictures: new Map() },
        { characters: [changedCharacter, other, sameLater], homebrew: [changed, redated, collector()], monsters: [], pictures: new Map() },
      ),
    ).toEqual({
      characters: [{ here: mine, inFile: changedCharacter }],
      monsters: [],
      homebrew: [{ here: folk, inFile: changed }],
    });
  });
});

describe('picks taken back', () => {
  const picks = ['alarm', 'taken-back:sleep', 'shield'];
  const c = { ...named('Bram', 'bram'), choices: { 'lamp:prepared': picks } };

  it('go through a backup and a merge as they are', () => {
    const read = readBackup(makeBackup(only(c), NOW, 'all').text);
    if (!read.ok) throw new Error(read.message);
    expect(read.characters).toEqual([c]);
    for (const onClash of ['addMissing', 'replace', 'keepBoth'] as const) {
      expect(mergeImport(only(), read, onClash, []).characters).toEqual([c]);
    }
  });

  it('make a character differ from the one here', () => {
    const without = { ...c, choices: { 'lamp:prepared': ['alarm', 'shield'] } };
    expect(findClashes(only(without), only(c)).characters).toHaveLength(1);
    expect(findClashes(only(c), only(c)).characters).toEqual([]);
  });
});

describe('mergeImport with homebrew', () => {
  const player: Character = {
    ...named('Bram', 'bram'),
    speciesId: 'hb-turnip',
    classId: 'hb-toll',
    choices: {
      'hb-toll:path': ['hb-collector'],
      'hb-toll:tool/hb-toll/nested': ['a'],
      'hb-turnip:skin': ['red', 'hb-turnip-not'],
      'dwarf:hb-toll': ['b'],
    },
    trackersUsed: { 'hb-collector:coins': 3, 'barbarian:rage': 1 },
  };
  const older = (h: Homebrew): Homebrew => ({ ...h, createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-01-01T00:00:00.000Z' });
  const itemNamed = (contents: Contents, name: string) => contents.homebrew.find((h) => h.item.name === name)!;

  it.each(['addMissing', 'replace', 'keepBoth'] as const)('does not write homebrew that differs only in its dates (%s)', (onClash) => {
    const here = { characters: [], homebrew: [turnipfolk(), tollKeeper(), collector()], monsters: [], pictures: new Map() };
    const merged = mergeImport(here, { characters: [player], homebrew: here.homebrew.map(older), monsters: [], pictures: new Map() }, onClash, []);
    expect(merged).toEqual(only(player));
  });

  it('writes homebrew that is new here under its own id', () => {
    expect(mergeImport(only(), brew(turnipfolk()), 'keepBoth', []).homebrew[0]!.id).toBe('hb-turnip');
  });

  it('replaces under the same id', () => {
    const theirs = turnipfolk({ speed: 25 });
    expect(mergeImport(brew(turnipfolk()), brew(theirs), 'replace', [])).toEqual(brew(theirs));
  });

  it('keeps both by moving the incoming one, and all that points at it, to a new id', () => {
    const here = brew(turnipfolk(), tollKeeper(), collector());
    const incoming = {
      characters: [player],
      homebrew: [turnipfolk({ speed: 25 }), tollKeeper({ hitDie: 10 }), collector({ description: 'New' })],
      monsters: [], pictures: new Map(),
    };
    const merged = mergeImport(here, incoming, 'keepBoth', []);
    const [folk, toll, coll] = ['Turnipfolk (2)', 'Toll Keeper (2)', 'Collector (2)'].map((n) => itemNamed(merged, n));
    for (const h of merged.homebrew) {
      expect(h.id).toMatch(/^hb-[0-9a-f-]{36}$/);
      expect(h.item.id).toBe(h.id);
    }
    expect(coll!.item).toMatchObject({ classId: toll!.id });
    expect(merged.characters).toEqual([
      {
        ...player,
        speciesId: folk!.id,
        classId: toll!.id,
        choices: {
          [`${toll!.id}:path`]: [coll!.id],
          [`${toll!.id}:tool/hb-toll/nested`]: ['a'],
          [`${folk!.id}:skin`]: ['red', 'hb-turnip-not'],
          'dwarf:hb-toll': ['b'],
        },
        trackersUsed: { [`${coll!.id}:coins`]: 3, 'barbarian:rage': 1 },
      },
    ]);
  });

  it('moves the ids of picks taken back too, and leaves other marks alone', () => {
    const picks = ['taken-back:hb-collector', 'hb-collector', 'taken-back:thief', 'taken-back:hb-gone'];
    const c = { ...player, choices: { 'hb-toll:path': picks } };
    const here = brew(tollKeeper(), collector());
    const merged = mergeImport(here, { characters: [c], homebrew: [tollKeeper({ hitDie: 10 }), collector()], monsters: [], pictures: new Map() }, 'keepBoth', []);
    const [toll, coll] = [itemNamed(merged, 'Toll Keeper (2)').id, itemNamed(merged, 'Collector (2)').id];
    expect(coll).not.toBe('hb-collector');
    expect(merged.characters[0]!.choices).toEqual({
      [`${toll}:path`]: [`taken-back:${coll}`, coll, 'taken-back:thief', 'taken-back:hb-gone'],
    });
  });

  it('numbers the name of the one it moves, past any number that is taken', () => {
    const names = (...h: Homebrew[]) => h.map((x) => x.item.name);
    const load = (here: Homebrew[], ...inFile: Homebrew[]) => names(...mergeImport(brew(...here), brew(...inFile), 'keepBoth', []).homebrew);
    const theirs = tollKeeper({ hitDie: 10 });
    expect(load([tollKeeper()], theirs)).toEqual(['Toll Keeper (2)']);
    expect(load([tollKeeper(), tollKeeper({ name: 'Toll Keeper (2)' }, 'hb-b')], theirs)).toEqual(['Toll Keeper (3)']);
    expect(load([tollKeeper({ name: 'Toll Keeper (2)' })], tollKeeper({ name: 'Toll Keeper (2)', hitDie: 10 }))).toEqual(['Toll Keeper (3)']);
    // One that comes with the file has it too.
    expect(load([tollKeeper()], theirs, tollKeeper({ name: 'Toll Keeper (2)' }, 'hb-b'))).toEqual(['Toll Keeper (3)', 'Toll Keeper (2)']);
    // Renamed there, it needs no number. Nor does another kind of thing, or one with no name.
    expect(load([tollKeeper()], tollKeeper({ name: 'Bridge Keeper' }))).toEqual(['Bridge Keeper']);
    expect(load([tollKeeper({ name: 'Bridge' }), turnipfolk({ name: 'Toll Keeper' })], theirs)).toEqual(['Toll Keeper']);
    expect(load([tollKeeper({ name: '' })], tollKeeper({ name: '', hitDie: 10 }))).toEqual(['']);
    const long = load([tollKeeper({ name: 'x'.repeat(200) })], tollKeeper({ name: 'x'.repeat(200), hitDie: 10 }))[0]!;
    expect([long.length, long.slice(-5)]).toEqual([200, 'x (2)']);
  });

  it('leaves every label alone when it numbers a name', () => {
    const labelled = (hitDie: number) =>
      tollKeeper({ hitDie, features: [{ id: 'f', name: 'Path', level: 3, text: '', choices: [{ id: 's', label: 'Toll Keeper subclass', count: { 1: 1 }, kind: 'subclass', options: [] }] }] });
    const [kept] = mergeImport(brew(labelled(8)), brew(labelled(10)), 'keepBoth', []).homebrew;
    expect(kept!.item).toEqual({ ...labelled(10).item, id: kept!.id, name: 'Toll Keeper (2)' });
  });

  it('numbers thousands of the same name quickly, each with its own', () => {
    const count = 4000;
    const all = (hitDie: number, name: (i: number) => string) => brew(...Array.from({ length: count }, (_, i) => tollKeeper({ hitDie, name: name(i) }, `hb-${i}`)));
    for (const name of [() => 'Toll Keeper', (i: number) => `Toll Keeper (${i + 1})`]) {
      const began = performance.now();
      const { homebrew } = mergeImport(all(8, name), all(10, name), 'keepBoth', []);
      expect(performance.now() - began).toBeLessThan(2500);
      expect(new Set(homebrew.map((h) => h.item.name)).size).toBe(count);
    }
  });

  it('points a background and a copied class at the new ids', () => {
    const lamplighter = (feet: string): Homebrew => {
      const h = newHomebrew('background');
      return { ...h, id: 'hb-lamp', item: { ...h.item, id: 'hb-lamp', description: feet } } as Homebrew;
    };
    const copy = tollKeeper({ name: 'Copy', subclassesFrom: 'hb-toll' }, 'hb-copy');
    const merged = mergeImport(
      brew(tollKeeper(), lamplighter('a')),
      { characters: [{ ...named('Ivy'), backgroundId: 'hb-lamp' }], homebrew: [copy, tollKeeper({ hitDie: 10 }), lamplighter('b')], monsters: [], pictures: new Map() },
      'keepBoth',
      [],
    );
    expect(itemNamed(merged, 'Copy')).toMatchObject({ id: 'hb-copy', item: { subclassesFrom: itemNamed(merged, 'Toll Keeper (2)').id } });
    expect(merged.characters[0]!.backgroundId).toBe(merged.homebrew[2]!.id);
    expect(merged.homebrew[2]!.id).not.toBe('hb-lamp');
  });

  it('copies an unchanged subclass whose class moved, so the character still has it', () => {
    const here = brew(tollKeeper(), collector());
    const file = { characters: [player], homebrew: [collector(), tollKeeper({ hitDie: 10 })], monsters: [], pictures: new Map() };
    const merged = mergeImport(here, file, 'keepBoth', []);
    const library = buildLibrary([...here.homebrew, ...merged.homebrew]);
    const names = derive(merged.characters[0]!, library).choices.flatMap((a) => a.choice.options.filter((o) => a.chosen.includes(o.id)).map((o) => o.name));
    expect(names).toEqual(['Collector (2)']);
    // The one here is still for the class here.
    expect(merged.homebrew.map((h) => h.id)).not.toContain('hb-collector');
  });

  it.each(['addMissing', 'replace', 'keepBoth'] as const)('never writes over homebrew it cannot read (%s)', (onClash) => {
    const merged = mergeImport(brew(collector()), { characters: [player], homebrew: [tollKeeper(), collector()], monsters: [], pictures: new Map() }, onClash, ['hb-toll']);
    const toll = itemNamed(merged, 'Toll Keeper');
    expect(toll.id).not.toBe('hb-toll');
    expect(merged.characters[0]!.classId).toBe(toll.id);
    // Nor changes the subclass here, which belongs to the one it cannot read.
    expect(merged.homebrew.map((h) => h.id)).not.toContain('hb-collector');
  });

  it.each(['replace', 'keepBoth'] as const)('keeps every item of a repeated id, and characters use the first (%s)', (onClash) => {
    const twice = [turnipfolk({ speed: 10 }), turnipfolk({ speed: 20 }), turnipfolk({ speed: 30 })];
    const merged = mergeImport(only(), { characters: [player], homebrew: twice, monsters: [], pictures: new Map() }, onClash, []);
    expect(merged.homebrew.map((h) => (h.item as Species).speed)).toEqual([10, 20, 30]);
    expect(new Set(merged.homebrew.map((h) => h.id)).size).toBe(3);
    expect(merged.characters[0]!.speciesId).toBe(merged.homebrew[0]!.id);
  });

  it('a repeated id loses nothing when the first replaces the one here and the second matches it', () => {
    const merged = mergeImport(brew(turnipfolk()), brew(turnipfolk({ speed: 25 }), turnipfolk()), 'replace', []);
    expect(merged.homebrew.map((h) => (h.item as Species).speed)).toEqual([25, 30]);
    expect(merged.homebrew[0]!.id).toBe('hb-turnip');
    expect(merged.homebrew[1]!.id).not.toBe('hb-turnip');
  });

  it('adding what is missing leaves everything here, and what comes in uses it', () => {
    const here = { characters: [{ ...player, level: 4 }], homebrew: [turnipfolk(), tollKeeper()], monsters: [], pictures: new Map() };
    const visitor = { ...player, id: 'visitor' };
    const missing = collector();
    const file = {
      characters: [player, visitor],
      homebrew: [turnipfolk({ speed: 25 }), missing, tollKeeper({ hitDie: 10 })],
      monsters: [], pictures: new Map(),
    };
    expect(mergeImport(here, file, 'addMissing', [])).toEqual({ characters: [visitor], homebrew: [missing], monsters: [], pictures: new Map() });
  });

  it('adding what is missing leaves out every version in the file of what is here', () => {
    const here = { characters: [player], homebrew: [turnipfolk()], monsters: [], pictures: new Map() };
    const file = {
      characters: [{ ...player, level: 2 }, player, { ...player, level: 3 }],
      homebrew: [turnipfolk({ speed: 10 }), turnipfolk(), turnipfolk({ speed: 20 })],
      monsters: [], pictures: new Map(),
    };
    expect(mergeImport(here, file, 'addMissing', [])).toEqual(only());
  });

  it('adding what is missing keeps every record of a repeated id that is not here, and characters use the first', () => {
    const file = {
      characters: [player, { ...player, name: 'Second' }],
      homebrew: [turnipfolk({ speed: 10 }), turnipfolk({ speed: 20 })],
      monsters: [], pictures: new Map(),
    };
    const merged = mergeImport(only(), file, 'addMissing', []);
    expect(merged.homebrew.map((h) => (h.item as Species).speed)).toEqual([10, 20]);
    expect(new Set(merged.homebrew.map((h) => h.id)).size).toBe(2);
    expect(merged.characters.map((c) => [c.name, c.speciesId])).toEqual([['Bram', 'hb-turnip'], ['Second', 'hb-turnip']]);
    expect(new Set(merged.characters.map((c) => c.id)).size).toBe(2);
  });

  it('adding what is missing brings in what cannot be read here under a new id, with what needs it', () => {
    const here = brew(collector({ description: 'Mine' }));
    const file = { characters: [player], homebrew: [tollKeeper(), collector(), turnipfolk()], monsters: [], pictures: new Map() };
    const merged = mergeImport(here, file, 'addMissing', ['hb-toll', 'bram']);
    const [bram] = merged.characters;
    expect([bram!.id, ...merged.homebrew.map((h) => h.id)]).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^(bram|hb-toll|hb-collector)$/)]),
    );
    const library = buildLibrary([...here.homebrew, ...merged.homebrew]);
    const read = derive(bram!, library);
    const names = read.choices.flatMap((a) => a.choice.options.filter((o) => a.chosen.includes(o.id)).map((o) => o.name));
    expect(bram!.classId).toBe(itemNamed(merged, 'Toll Keeper').id);
    expect(names).toEqual(['Collector (2)']);
  });

  it('gives the same sheet on an empty device', () => {
    const all = [turnipfolk({ speed: 25 }), tollKeeper(), collector(), copyOf('species', turnipfolk().item)];
    const text = makeBackup({ characters: [player], homebrew: neededBy([player], all), monsters: [], pictures: new Map() }, NOW, 'one').text;
    const read = readBackup(text);
    if (!read.ok) throw new Error(read.message);
    const merged = mergeImport(only(), read, 'keepBoth', []);
    expect(merged.homebrew.map((h) => h.item.name)).toEqual(['Turnipfolk', 'Toll Keeper', 'Collector']);
    expect(derive(merged.characters[0]!, buildLibrary(merged.homebrew))).toEqual(derive(player, buildLibrary(all)));
  });
});

describe('pictures in a file', () => {
  const thora = named('Thora', 'a');
  const wick = named('Wick', 'b');
  const withPictures = (characters: Character[], ...pictures: [string, Picture][]): Contents => ({
    characters, homebrew: [], monsters: [], pictures: new Map(pictures),
  });

  it('a backup without any is byte for byte as it was before there were pictures', () => {
    const folk = turnipfolk();
    const { text } = makeBackup({ ...only(thora), homebrew: [folk] }, NOW, 'all');
    const before = { format: 'pathazar-backup', version: 2, exportedAt: NOW.toISOString(), characters: [thora], homebrew: [folk] };
    expect(text).toBe(JSON.stringify(before, null, 2));
  });

  it('a backup with some is version 3, which an older app refuses, and reads back the same', () => {
    const contents = withPictures([thora, wick], ['a', pictureOf(1)]);
    const { text } = makeBackup(contents, NOW, 'all');
    expect(JSON.parse(text)).toMatchObject({ version: 3, pictures: [{ characterId: 'a' }] });
    expect(readBackup(text)).toEqual({ ok: true, ...contents });
  });

  it('only the pictures of the characters in it go in', () => {
    const { text } = makeBackup(withPictures([thora], ['b', pictureOf(2)]), NOW, 'one');
    expect(JSON.parse(text).version).toBe(2);
    expect(text).not.toContain('pictures');
  });

  const good = toFile('a', pictureOf(1));
  const v3 = (pictures: unknown) => file({ version: 3, characters: [thora], pictures });

  it('version 3 may have none', () => {
    expect(readBackup(v3([]))).toEqual({ ok: true, ...only(thora) });
  });

  it.each<[string, unknown]>([
    ['a PNG', [{ ...good, jpeg: btoa('\x89PNG\r\n') }]],
    ['HTML', [{ ...good, jpeg: btoa('<html></html>') }]],
    ['201 KB', [toFile('a', { ...pictureOf(1), jpeg: jpegOf(1, 201_000) })]],
    ['one damaged among good ones', [good, {}]],
    ['one of a character that is not in the file', [good, { ...good, characterId: 'b' }]],
    ['two of one character', [good, good]],
    ['no list', undefined],
    ['something that is not a list', {}],
  ])('refuses the whole file for %s', (_, pictures) => {
    expect(readBackup(v3(pictures))).toEqual(refused(DAMAGED));
  });

  it('a newer character beside a damaged picture is still called newer', () => {
    const newer = { ...thora, schemaVersion: 2 };
    expect(readBackup(file({ version: 3, characters: [newer], pictures: [{}] }))).toEqual(refused(NEWER));
  });

  describe('when restored', () => {
    const [mine, theirs] = [pictureOf(1), pictureOf(2)];
    const ANSWERS = ['addMissing', 'replace', 'keepBoth'] as const;
    const changed = { ...thora, level: 2 };
    const clashes = (here: Contents, from: Contents) => findClashes(here, from).characters.length;

    it.each(ANSWERS)('go with a new character (%s)', (answer) => {
      expect(mergeImport(only(wick), withPictures([thora], ['a', theirs]), answer, [])).toEqual(withPictures([thora], ['a', theirs]));
    });

    it.each(ANSWERS)('go to a character that is the same here but has none, without asking (%s)', (answer) => {
      const from = withPictures([{ ...thora, updatedAt: '2020-01-01T00:00:00.000Z' }], ['a', theirs]);
      expect(clashes(only(thora), from)).toBe(0);
      expect(mergeImport(only(thora), from, answer, [])).toEqual(withPictures([], ['a', theirs]));
    });

    it.each(ANSWERS)('are left out if the same picture is here, whatever its date (%s)', (answer) => {
      const here = withPictures([thora], ['a', mine]);
      const from = withPictures([thora], ['a', { ...mine, updatedAt: '2020-01-01T00:00:00.000Z' }]);
      expect(clashes(here, from)).toBe(0);
      expect(mergeImport(here, from, answer, [])).toEqual(only());
    });

    it('a different picture alone is a clash', () => {
      const [here, from] = [withPictures([thora], ['a', mine]), withPictures([thora], ['a', theirs])];
      expect(clashes(here, from)).toBe(1);
      expect(mergeImport(here, from, 'addMissing', [])).toEqual(only());
      expect(mergeImport(here, from, 'replace', [])).toEqual(from);
      const both = mergeImport(here, from, 'keepBoth', []);
      const [extra] = both.characters;
      expect(extra!.id).not.toBe('a');
      expect(both).toEqual(withPictures([{ ...thora, id: extra!.id }], [extra!.id, theirs]));
      // What was given is as it was.
      expect([...here.pictures, ...from.pictures]).toEqual([['a', mine], ['a', theirs]]);
    });

    it('follow the answer when the character differs too', () => {
      const [here, from] = [withPictures([thora], ['a', mine]), withPictures([changed], ['a', theirs])];
      expect(mergeImport(here, from, 'addMissing', [])).toEqual(only());
      expect(mergeImport(here, from, 'replace', [])).toEqual(from);
      const both = mergeImport(here, from, 'keepBoth', []);
      expect([...both.pictures]).toEqual([[both.characters[0]!.id, theirs]]);
      // A different character here is left just as it is, even without a picture.
      expect(mergeImport(only(thora), from, 'addMissing', [])).toEqual(only());
    });

    it.each(ANSWERS)('none in the file leaves the one here (%s)', (answer) => {
      const here = withPictures([thora], ['a', mine]);
      expect(clashes(here, only(thora))).toBe(0);
      expect(mergeImport(here, only(changed), answer, []).pictures.size).toBe(0);
    });

    it.each(ANSWERS)('go to the new id when a stored record that cannot be opened has the old one (%s)', (answer) => {
      const merged = mergeImport({ ...only(), monsters: [], pictures: new Map([['a', mine]]) }, withPictures([thora], ['a', theirs]), answer, ['a']);
      const [saved] = merged.characters;
      expect(saved!.id).not.toBe('a');
      expect([...merged.pictures]).toEqual([[saved!.id, theirs]]);
    });

    it.each(ANSWERS)('go to every character of a repeated id (%s)', (answer) => {
      const merged = mergeImport(only(), withPictures([thora, changed], ['a', theirs]), answer, []);
      expect(merged.characters).toHaveLength(2);
      expect([...merged.pictures]).toEqual(merged.characters.map((c) => [c.id, theirs]));
    });

    it('a repeated id fills the gap here, and Replace takes the first that differs', () => {
      const from = withPictures([thora, changed], ['a', theirs]);
      expect(mergeImport(only(thora), from, 'addMissing', [])).toEqual(withPictures([], ['a', theirs]));
      const replaced = mergeImport(withPictures([thora], ['a', mine]), from, 'replace', []);
      expect(replaced.characters.map((c) => c.level)).toEqual([1, 2]);
      expect(replaced.characters[0]!.id).toBe('a');
      expect([...replaced.pictures.keys()]).toEqual(replaced.characters.map((c) => c.id));
    });
  });
});

describe('monsters in a file', () => {
  const thora = named('Thora', 'a');
  const crocodile = clatterjaw();
  const contents = (change: Partial<Contents>): Contents => ({ ...only(), ...change });
  const pictured = (id: string, fill: number) => new Map([[id, pictureOf(fill)]]);
  const v4 = (change: Record<string, unknown>) => file({ version: 4, characters: [], monsters: [crocodile], ...change });

  it('a backup with some is version 4 and reads back the same, secret and picture included', () => {
    const all = contents({
      characters: [thora], homebrew: [turnipfolk()], monsters: [crocodile, soggyBottom()],
      pictures: new Map([['a', pictureOf(1)], [crocodile.id, pictureOf(2)]]),
    });
    const { text } = makeBackup(all, NOW, 'all');
    expect(JSON.parse(text).version).toBe(4);
    expect(readBackup(text)).toEqual({ ok: true, ...all });
  });

  it('a backup without any is byte for byte as it was before there were monsters', () => {
    const { text } = makeBackup(contents({ characters: [thora], pictures: pictured('a', 1) }), NOW, 'all');
    const before = {
      format: 'pathazar-backup', version: 3, exportedAt: NOW.toISOString(), characters: [thora], homebrew: [],
      pictures: [toFile('a', pictureOf(1))],
    };
    expect(text).toBe(JSON.stringify(before, null, 2));
  });

  it('one alone, without a picture, reads back the same, and gives the file its name', () => {
    const one = makeBackup(contents({ monsters: [crocodile] }), NOW, 'one');
    expect(readBackup(one.text)).toEqual({ ok: true, ...contents({ monsters: [crocodile] }) });
    expect(one.filename).toBe('clatterjaw-2026-12-26.pathazar.json');
    expect(makeBackup(contents({ monsters: [soggyBottom({ name: ' ' })] }), NOW, 'one').filename).toBe(
      'monster-2026-12-26.pathazar.json',
    );
  });

  it('only the pictures of what is in it go in', () => {
    const { text } = makeBackup(contents({ monsters: [crocodile], pictures: pictured('mon-other', 1) }), NOW, 'one');
    expect(text).not.toContain('pictures');
  });

  it('only version 4 has any', () => {
    expect(readBackup(file({ version: 3, pictures: [], monsters: [crocodile] }))).toEqual({ ok: true, ...only() });
  });

  it.each<[string, Record<string, unknown>]>([
    ['no list of monsters', { monsters: undefined }],
    ['monsters that are not a list', { monsters: {} }],
    ['one damaged among good ones', { monsters: [crocodile, { ...soggyBottom(), danger: '99' }] }],
    ['Armor Class of a million', { monsters: [clatterjaw({ own: { armorClass: 1_000_000 } })] }],
    ['a damaged character beside a good one', { characters: [{}] }],
    ['a picture without its monster', { pictures: [toFile('mon-other', pictureOf(1))] }],
    ['a damaged picture', { pictures: [{ ...toFile(crocodile.id, pictureOf(1)), jpeg: btoa('<html></html>') }] }],
    ['two pictures of one monster', { pictures: [toFile(crocodile.id, pictureOf(1)), toFile(crocodile.id, pictureOf(2))] }],
    ['pictures that are not a list', { pictures: null }],
    ['a character with the id of a monster', { characters: [named('Thora', crocodile.id)] }],
  ])('refuses the whole file for %s', (_, change) => {
    expect(readBackup(v4(change))).toEqual(refused(DAMAGED));
  });

  it('a newer monster is called newer, even beside a damaged one', () => {
    expect(readBackup(v4({ monsters: [{}, { ...crocodile, schemaVersion: 2 }] }))).toEqual(refused(NEWER));
  });

  it('keeps HTML in a name as plain text', () => {
    const name = '<img src=x onerror=alert(1)>';
    expect(readBackup(v4({ monsters: [clatterjaw({ name })] }))).toMatchObject({ ok: true, monsters: [{ name }] });
  });

  describe('when restored', () => {
    const changed = clatterjaw({ look: 'Fewer teeth.' });
    const here = contents({ monsters: [crocodile], pictures: pictured(crocodile.id, 1) });
    const from = contents({ monsters: [changed], pictures: pictured(crocodile.id, 2) });

    it('are asked about if they differ by more than their dates, or by their picture', () => {
      expect(findClashes(here, from).monsters).toEqual([{ here: crocodile, inFile: changed }]);
      const redated = { ...crocodile, updatedAt: '2020-01-01T00:00:00.000Z' };
      expect(findClashes(here, contents({ monsters: [redated] })).monsters).toEqual([]);
      expect(findClashes(here, contents({ monsters: [redated], pictures: pictured(crocodile.id, 2) })).monsters).toHaveLength(1);
    });

    it('follow the answer, each with its picture', () => {
      expect(mergeImport(here, from, 'addMissing', [])).toEqual(only());
      expect(mergeImport(here, from, 'replace', [])).toEqual(from);
      const both = mergeImport(here, from, 'keepBoth', []);
      const { id } = both.monsters[0]!;
      expect(id).toMatch(/^mon-/);
      expect(id).not.toBe(crocodile.id);
      expect(both).toEqual(contents({ monsters: [{ ...changed, id }], pictures: pictured(id, 2) }));
    });

    it('a picture that is missing here comes alone', () => {
      const [without, withOne] = [contents({ monsters: [crocodile] }), contents({ monsters: [crocodile], pictures: pictured(crocodile.id, 2) })];
      expect(mergeImport(without, withOne, 'keepBoth', [])).toEqual(contents({ pictures: pictured(crocodile.id, 2) }));
    });

    it.each(['addMissing', 'replace', 'keepBoth'] as const)('never write over one that cannot be opened (%s)', (answer) => {
      const [saved] = mergeImport(only(), from, answer, [crocodile.id]).monsters;
      expect(saved!.id).not.toBe(crocodile.id);
      expect(saved!.name).toBe('Clatterjaw');
    });

    it('never share an id, and so a picture, with a character', () => {
      const odd = contents({ characters: [named('Thora', crocodile.id)], pictures: pictured(crocodile.id, 1) });
      const monsters = mergeImport(odd, from, 'replace', []);
      expect(monsters.monsters[0]!.id).not.toBe(crocodile.id);
      expect([...monsters.pictures.keys()]).toEqual([monsters.monsters[0]!.id]);
      const characters = mergeImport(here, odd, 'replace', []);
      expect(characters.characters[0]!.id).not.toBe(crocodile.id);
      expect([...characters.pictures.keys()]).toEqual([characters.characters[0]!.id]);
    });
  });
});
