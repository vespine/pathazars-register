import { describe, expect, it } from 'vitest';
import { duplicate, newCharacter, parseCharacter, parseScore, type Character } from './model';

const filled = (): Character => ({
  ...newCharacter(),
  name: 'Brunna',
  level: 3,
  speciesId: 'dwarf',
  classId: 'barbarian',
  backgroundId: 'soldier',
  baseScores: { str: 15, dex: 13, con: 14, int: null, wis: 1, cha: 20 },
  choices: { 'barbarian:skills': ['athletics'], 'soldier:boosts': ['str', 'str', 'con'] },
  armorId: 'leather',
  shield: true,
  trackersUsed: { 'barbarian:rage': 2 },
  currentHp: 0,
  overrides: { ac: 17.5 },
});

/** The result of parsing, which the test expects to succeed. */
function parsed(raw: unknown): Character {
  const result = parseCharacter(raw);
  if (!result.ok) throw new Error(`refused: ${result.reason}`);
  return result.value;
}

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value));

describe('newCharacter', () => {
  it('starts at level 1 with everything else empty', () => {
    const c = newCharacter();
    expect(c).toEqual({
      schemaVersion: 1,
      id: expect.any(String),
      edition: '5.5e',
      name: '',
      level: 1,
      speciesId: null,
      classId: null,
      backgroundId: null,
      baseScores: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
      choices: {},
      armorId: null,
      shield: false,
      trackersUsed: {},
      currentHp: null,
      overrides: {},
      createdAt: expect.any(String),
      updatedAt: c.createdAt,
    });
    expect(Date.parse(c.createdAt)).not.toBeNaN();
    expect(c.id).not.toBe('');
  });

  it('gives each character its own id', () => {
    expect(newCharacter().id).not.toBe(newCharacter().id);
  });
});

describe('duplicate', () => {
  it('copies the character under a new id and name, with fresh dates', () => {
    const original = { ...filled(), createdAt: '2020-01-01T00:00:00.000Z', updatedAt: '2020-02-01T00:00:00.000Z' };
    const copy = duplicate(original);
    expect(copy).toEqual({
      ...original,
      id: expect.any(String),
      name: 'Brunna (copy)',
      createdAt: expect.any(String),
      updatedAt: copy.createdAt,
    });
    expect(copy.id).not.toBe(original.id);
    expect(Date.parse(copy.createdAt)).toBeGreaterThan(Date.parse(original.updatedAt));
  });

  it('shares nothing nested with the original', () => {
    const original = filled();
    const copy = duplicate(original);
    copy.baseScores.str = 3;
    copy.choices['barbarian:skills'].push('nature');
    copy.trackersUsed['barbarian:rage'] = 0;
    copy.overrides.ac = 1;
    expect(original).toMatchObject({
      baseScores: { str: 15 },
      choices: { 'barbarian:skills': ['athletics'] },
      trackersUsed: { 'barbarian:rage': 2 },
      overrides: { ac: 17.5 },
    });
  });
});

describe('parseScore', () => {
  it('reads a whole number from 1 to 20', () => {
    expect(parseScore('16')).toBe(16);
    expect(parseScore('1')).toBe(1);
    expect(parseScore('20')).toBe(20);
    expect(parseScore(' 12 ')).toBe(12);
  });

  it('gives null for anything else', () => {
    for (const bad of ['', '  ', '0', '21', '99', '-3', '+3', '12.5', '16.0', 'abc', '1e1', '0x10', '1 2']) {
      expect(parseScore(bad), bad).toBeNull();
    }
  });
});

describe('parseCharacter', () => {
  it('accepts a new and a filled character after a trip through JSON', () => {
    expect(parseCharacter(json(newCharacter())).ok).toBe(true);
    const c = filled();
    expect(parsed(json(c))).toEqual(c);
  });

  it('gives a result that survives JSON and structuredClone', () => {
    const c = parsed(json(filled()));
    expect(json(c)).toEqual(c);
    expect(structuredClone(c)).toEqual(c);
  });

  it('says a later schema is newer, whatever else is in it', () => {
    expect(parseCharacter({ ...newCharacter(), schemaVersion: 2 })).toEqual({ ok: false, reason: 'newer' });
    expect(parseCharacter({ schemaVersion: 7 })).toEqual({ ok: false, reason: 'newer' });
  });

  it('refuses things that are not a character', () => {
    for (const bad of [null, undefined, 4, 'x', [], {}]) {
      expect(parseCharacter(bad)).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it.each<[string, unknown]>([
    ['schemaVersion', 0],
    ['schemaVersion', 1.5],
    ['schemaVersion', '2'],
    ['id', ''],
    ['id', 4],
    ['edition', '3.5e'],
    ['name', null],
    ['level', 'x'],
    ['level', 0],
    ['level', 21],
    ['level', 2.5],
    ['speciesId', 4],
    ['classId', undefined],
    ['backgroundId', []],
    ['baseScores', null],
    ['baseScores', {}],
    ['baseScores', { str: 0, dex: null, con: null, int: null, wis: null, cha: null }],
    ['baseScores', { str: 21, dex: null, con: null, int: null, wis: null, cha: null }],
    ['baseScores', { str: '15', dex: null, con: null, int: null, wis: null, cha: null }],
    ['baseScores', { str: 10.5, dex: null, con: null, int: null, wis: null, cha: null }],
    ['choices', []],
    ['choices', { a: [1] }],
    ['choices', { a: 'athletics' }],
    ['choices', { a: new Array(1) }],
    ['armorId', false],
    ['shield', 'yes'],
    ['trackersUsed', null],
    ['trackersUsed', { a: -1 }],
    ['trackersUsed', { a: 1.5 }],
    ['currentHp', -1],
    ['currentHp', 2.5],
    ['currentHp', '3'],
    ['overrides', { ac: NaN }],
    ['overrides', { ac: Infinity }],
    ['overrides', { ac: '17' }],
    ['createdAt', 'yesterday-ish'],
    ['createdAt', 0],
    ['updatedAt', ''],
    // Parseable, but not the shape toISOString writes, so they would sort wrongly.
    ['createdAt', '2026-01-01'],
    ['createdAt', '2026-01-01T00:00:00Z'],
    ['updatedAt', '2026-01-01T01:00:00.000+01:00'],
    ['updatedAt', 'January 1, 2026'],
    ['updatedAt', '2026-02-30T00:00:00.000Z'],
    ['updatedAt', '2026-13-01T00:00:00.000Z'],
    ['currentHp', 2 ** 53],
    ['currentHp', 1e300],
    ['trackersUsed', { a: 2 ** 53 }],
  ])('refuses %s of %o', (field, value) => {
    expect(parseCharacter({ ...filled(), [field]: value })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('accepts either edition and any level from 1 to 20, so later backups still load', () => {
    expect(parsed({ ...newCharacter(), edition: '2014' }).edition).toBe('2014');
    for (const level of [1, 6, 20]) expect(parsed({ ...newCharacter(), level }).level).toBe(level);
  });

  it('accepts the largest safe counts', () => {
    const most = Number.MAX_SAFE_INTEGER;
    const c = parsed({ ...newCharacter(), currentHp: most, trackersUsed: { a: most } });
    expect(c.currentHp).toBe(most);
    expect(c.trackersUsed).toEqual({ a: most });
  });

  it('keeps content ids it does not recognise', () => {
    const c = parsed({
      ...newCharacter(),
      classId: 'homebrew-bard',
      armorId: 'mithril',
      choices: { 'homebrew-bard:songs': ['dirge', 'taken-back:waltz'] },
      trackersUsed: { 'homebrew-bard:verse': 1 },
    });
    expect(c.classId).toBe('homebrew-bard');
    expect(c.armorId).toBe('mithril');
    expect(c.choices).toEqual({ 'homebrew-bard:songs': ['dirge', 'taken-back:waltz'] });
    expect(c.trackersUsed).toEqual({ 'homebrew-bard:verse': 1 });
  });

  it('drops fields it does not know', () => {
    const c = filled();
    const raw = { ...c, extra: '<b>', baseScores: { ...c.baseScores, luck: 3 } };
    expect(parsed(raw)).toEqual(c);
    expect(parsed(raw)).not.toHaveProperty('extra');
    expect(parsed(raw).baseScores).not.toHaveProperty('luck');
  });

  it('copies what it is given', () => {
    const raw = filled();
    const c = parsed(raw);
    raw.choices['barbarian:skills'].push('nature');
    raw.baseScores.str = 3;
    expect(c.choices['barbarian:skills']).toEqual(['athletics']);
    expect(c.baseScores.str).toBe(15);
  });

  it('is not fooled by __proto__ and constructor keys', () => {
    const text = JSON.stringify(newCharacter())
      .replace('"choices":{}', '"choices":{"__proto__":["a"],"constructor":["b"]}')
      .replace('"trackersUsed":{}', '"trackersUsed":{"__proto__":1}')
      .replace('"overrides":{}', '"overrides":{"__proto__":2}');
    const c = parsed(JSON.parse(text));
    for (const record of [c.choices, c.trackersUsed, c.overrides]) {
      expect(Object.getPrototypeOf(record)).toBeNull();
    }
    expect(Object.keys(c.choices)).toEqual(['__proto__', 'constructor']);
    expect(Object.keys(c.trackersUsed)).toEqual(['__proto__']);
    expect(Object.keys(c.overrides)).toEqual(['__proto__']);
  });

  it('has no inherited entries in the records of a new, duplicated or parsed character', () => {
    for (const c of [newCharacter(), duplicate(newCharacter()), parsed(json(newCharacter()))]) {
      expect(c.choices.constructor).toBeUndefined();
      expect(c.trackersUsed.constructor).toBeUndefined();
      expect(c.overrides.constructor).toBeUndefined();
    }
  });
});
