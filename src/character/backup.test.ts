import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeBackup, mergeImport, readBackup } from './backup';
import { newCharacter, type Character } from './model';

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

const file = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    format: 'pathazar-backup',
    version: 1,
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
    expect(readBackup(makeBackup(cs, NOW, 'all').text)).toEqual({ ok: true, characters: cs });
  });

  it('writes the backup file format, indented by two spaces', () => {
    const { text } = makeBackup([], NOW, 'all');
    expect(text).toBe(JSON.stringify(JSON.parse(text), null, 2));
    expect(JSON.parse(text)).toEqual({
      format: 'pathazar-backup',
      version: 1,
      exportedAt: NOW.toISOString(),
      characters: [],
      homebrew: [],
    });
  });

  it('names a backup of everything by date, even with only one character', () => {
    expect(makeBackup([named('Brunna')], NOW, 'all').filename).toBe(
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
    expect(makeBackup([named(name)], NOW, 'one').filename).toBe(`${slug}-2026-12-26.pathazar.json`);
  });

  it("uses the device's local date, not the UTC one", () => {
    vi.stubEnv('TZ', 'Pacific/Auckland');
    const lateOnThe4thUtc = new Date('2027-01-04T20:00:00.000Z');
    expect(makeBackup([], lateOnThe4thUtc, 'all').filename).toBe(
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
    expect(readBackup(file())).toEqual({ ok: true, characters: [] });
    expect(readBackup(`\uFEFF${file()}`)).toEqual({ ok: true, characters: [] });
  });

  it.each<[string, Record<string, unknown>]>([
    ['version 2', { version: 2 }],
    ['version 2 with a changed shape', { version: 2, characters: {}, homebrew: undefined }],
    ['a newer character', { characters: [{ ...newCharacter(), schemaVersion: 2 }] }],
    [
      'a newer character after a damaged one',
      { characters: [{}, { ...newCharacter(), schemaVersion: 2 }] },
    ],
    ['homebrew content', { homebrew: [{}] }],
    ['homebrew content and a damaged character', { homebrew: [{}], characters: [{}] }],
  ])('calls %s newer', (_, over) => {
    expect(readBackup(file(over))).toEqual(refused(NEWER));
  });

  it.each<[string, Record<string, unknown>]>([
    ['one damaged character among good ones', { characters: [newCharacter(), {}, newCharacter()] }],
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

  it('refuses text over 5,000,000 characters before reading it', () => {
    expect(readBackup('x'.repeat(5_000_001))).toEqual(refused(TOO_BIG));
    expect(readBackup('x'.repeat(5_000_000))).toEqual(refused(NOT_A_BACKUP));
  });

  it('keeps HTML in a name as plain text', () => {
    const c = named('<img src=x onerror=alert(1)>');
    expect(readBackup(file({ characters: [c] }))).toEqual({ ok: true, characters: [c] });
  });
});

describe('mergeImport', () => {
  const mine = named('Mine', 'a');
  const theirs = { ...named('Theirs', 'a'), updatedAt: '2020-01-02T03:04:05.000Z' };

  it('keeps the id when replacing', () => {
    expect(mergeImport([mine], [theirs], 'replace')).toEqual([theirs]);
  });

  it('gives the clashing import a new id when keeping both', () => {
    const [saved, ...rest] = mergeImport([mine], [theirs], 'keepBoth');
    expect(rest).toEqual([]);
    expect(saved!.id).not.toBe('a');
    expect(saved).toEqual({ ...theirs, id: saved!.id });
  });

  it('returns only the incoming records, unchanged when nothing clashes', () => {
    const other = named('Other', 'b');
    expect(mergeImport([mine], [other], 'keepBoth')).toEqual([other]);
  });

  it.each(['replace', 'keepBoth'] as const)(
    'never writes over a reserved id (%s)',
    (onClash) => {
      const [saved] = mergeImport([mine], [theirs], onClash, ['a']);
      expect(saved!.id).not.toBe('a');
    },
  );

  it.each(['replace', 'keepBoth'] as const)('keeps every record of a repeated id (%s)', (onClash) => {
    const incoming = [named('First', 'b'), named('Second', 'b'), named('Third', 'b')];
    const saved = mergeImport([], incoming, onClash);
    expect(saved.map((c) => c.name)).toEqual(['First', 'Second', 'Third']);
    expect(saved[0]!.id).toBe('b');
    expect(new Set(saved.map((c) => c.id)).size).toBe(3);
  });

  it('never makes a new id that is existing, incoming or reserved', () => {
    const ids = ['existing', 'incoming', 'reserved', 'fresh'] as const;
    const uuid = vi.spyOn(crypto, 'randomUUID');
    for (const id of ids) uuid.mockReturnValueOnce(id as ReturnType<Crypto['randomUUID']>);
    const saved = mergeImport(
      [named('A', 'existing')],
      [named('B', 'existing'), named('C', 'incoming')],
      'keepBoth',
      ['reserved'],
    );
    expect(saved.map((c) => c.id)).toEqual(['fresh', 'incoming']);
  });

  it('does not change its inputs', () => {
    const existing = [named('Mine', 'a')];
    const incoming = [named('One', 'a'), named('Two', 'a')];
    const reserved = ['a'];
    const before = structuredClone({ existing, incoming, reserved });
    mergeImport(existing, incoming, 'keepBoth', reserved);
    expect({ existing, incoming, reserved }).toEqual(before);
  });
});
