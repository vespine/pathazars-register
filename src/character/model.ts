// The saved character: only the player's choices, never calculated numbers.
// parseCharacter is the one gate for anything read from storage or a file.

import type { Ability, Edition } from '../rules/types';

export interface Character {
  schemaVersion: 1;
  id: string;
  edition: Edition;
  name: string;
  level: number;
  speciesId: string | null;
  classId: string | null;
  backgroundId: string | null;
  baseScores: Record<Ability, number | null>;
  /** Key: `${contentId}:${choiceId}`; boosts repeat an id. One taken back may leave a mark: see `TAKEN_BACK`. */
  choices: Record<string, string[]>;
  armorId: string | null;
  shield: boolean;
  /** Key: `${contentId}:${trackerId}`. */
  trackersUsed: Record<string, number>;
  /** null means at maximum. */
  currentHp: number | null;
  /** Stored now, used in stage 4. */
  overrides: Record<string, number>;
  createdAt: string;
  updatedAt: string;
}

/**
 * In `choices`, goes before the id of a pick he took back while others didn't count. It fills the place that
 * the pick would, at any level, so that none of the others steps into it. No option has such an id, so a
 * version of the app that doesn't know them passes over them.
 */
export const TAKEN_BACK = 'taken-back:';
export const isTakenBack = (entry: string): boolean => entry.startsWith(TAKEN_BACK);
export const idOf = (entry: string): string => (isTakenBack(entry) ? entry.slice(TAKEN_BACK.length) : entry);

/** Above this build's own limit, so that later backups still load. */
const HIGHEST_STORED_LEVEL = 20;

/** A record with no prototype, so keys like `__proto__` and `constructor` are just keys. */
export function record<T>(entries: [string, T][] = []): Record<string, T> {
  const result: Record<string, T> = Object.create(null);
  for (const [key, value] of entries) result[key] = value;
  return result;
}

const copyChoices = (choices: Character['choices']): Character['choices'] =>
  record(Object.entries(choices).map(([key, picks]) => [key, [...picks]]));

export function newCharacter(): Character {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    edition: '5.5e',
    name: '',
    level: 1,
    speciesId: null,
    classId: null,
    backgroundId: null,
    baseScores: { str: null, dex: null, con: null, int: null, wis: null, cha: null },
    choices: record(),
    armorId: null,
    shield: false,
    trackersUsed: record(),
    currentHp: null,
    overrides: record(),
    createdAt: now,
    updatedAt: now,
  };
}

export function duplicate(c: Character): Character {
  const now = new Date().toISOString();
  return {
    ...c,
    id: crypto.randomUUID(),
    name: `${c.name} (copy)`,
    baseScores: { ...c.baseScores },
    choices: copyChoices(c.choices),
    trackersUsed: record(Object.entries(c.trackersUsed)),
    overrides: record(Object.entries(c.overrides)),
    createdAt: now,
    updatedAt: now,
  };
}

export const isScore = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 20;

/** A score as typed: a whole number from 1 to 20, else null. */
export function parseScore(input: string): number | null {
  const text = input.trim();
  if (!/^\d+$/.test(text)) return null;
  const score = Number(text);
  return isScore(score) ? score : null;
}

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown): v is string | null => v === null || isString(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** Exactly as toISOString writes it, because lists sort these as text. */
export const isDate = (v: unknown): v is string => {
  if (!isString(v)) return false;
  const date = new Date(v);
  // toISOString throws on an invalid date.
  return !Number.isNaN(date.getTime()) && date.toISOString() === v;
};
// Array.from turns holes into undefined, which every() would otherwise skip.
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && Array.from(v).every(isString);

/** A copy of the record if every value passes the check, else null. */
function parseRecord<T>(raw: unknown, isValue: (v: unknown) => v is T): Record<string, T> | null {
  if (!isObject(raw)) return null;
  const entries = Object.entries(raw);
  if (!entries.every((entry): entry is [string, T] => isValue(entry[1]))) return null;
  return record(entries);
}

function parseScores(raw: unknown): Character['baseScores'] | null {
  if (!isObject(raw)) return null;
  const { str, dex, con, int, wis, cha } = raw;
  const isStored = (v: unknown): v is number | null => v === null || isScore(v);
  if (!isStored(str) || !isStored(dex) || !isStored(con)) return null;
  if (!isStored(int) || !isStored(wis) || !isStored(cha)) return null;
  return { str, dex, con, int, wis, cha };
}

type Parsed = { ok: true; value: Character } | { ok: false; reason: 'invalid' | 'newer' };

/**
 * Checks untrusted data and builds a fresh character from the fields it knows. It drops the rest, so any
 * new saved field must raise `schemaVersion`, or an older copy of the app would save the character back
 * without it.
 */
export function parseCharacter(raw: unknown): Parsed {
  const invalid: Parsed = { ok: false, reason: 'invalid' };
  if (!isObject(raw)) return invalid;

  const { schemaVersion, id, edition, name, level, speciesId, classId, backgroundId } = raw;
  // Checked first: a later version may have changed any other field.
  if (typeof schemaVersion === 'number' && Number.isInteger(schemaVersion) && schemaVersion > 1) {
    return { ok: false, reason: 'newer' };
  }
  const { armorId, shield, currentHp, createdAt, updatedAt } = raw;
  const baseScores = parseScores(raw.baseScores);
  const choices = parseRecord(raw.choices, isStrings);
  const trackersUsed = parseRecord(raw.trackersUsed, isCount);
  const overrides = parseRecord(raw.overrides, isFiniteNumber);

  if (
    schemaVersion !== 1 ||
    !isString(id) || id === '' ||
    (edition !== '5.5e' && edition !== '2014') ||
    !isString(name) ||
    !isCount(level) || level < 1 || level > HIGHEST_STORED_LEVEL ||
    !isId(speciesId) || !isId(classId) || !isId(backgroundId) || !isId(armorId) ||
    typeof shield !== 'boolean' ||
    !(currentHp === null || isCount(currentHp)) ||
    !isDate(createdAt) || !isDate(updatedAt) ||
    !baseScores || !choices || !trackersUsed || !overrides
  ) {
    return invalid;
  }

  return {
    ok: true,
    value: {
      schemaVersion, id, edition, name, level, speciesId, classId, backgroundId, baseScores,
      choices: copyChoices(choices),
      armorId, shield, trackersUsed, currentHp, overrides, createdAt, updatedAt,
    },
  };
}
