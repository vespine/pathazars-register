// A monster that he has made up: what it is, what it does and its secret. Its numbers are not in it, but
// are worked out from its danger, except for those he has set himself: see numbers.ts.
// parseMonster is the one gate for anything read from storage or a file.

import { isDate, isObject } from '../character/model';
import { skills as SKILLS } from '../content/srd52/shared/skills';
import { LONGEST_LIST, LONGEST_NAME, LONGEST_TEXT } from '../homebrew/model';
import type { Ability } from '../rules/types';
import { readRoll } from './roll';

export const DANGERS = [
  '0', '1/8', '1/4', '1/2', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17',
  '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
] as const;
/** The rules' Challenge Rating. */
export type Danger = (typeof DANGERS)[number];

export const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'] as const;
export type Size = (typeof SIZES)[number];

export const CREATURE_TYPES = [
  'Aberration', 'Beast', 'Celestial', 'Construct', 'Dragon', 'Elemental', 'Fey', 'Fiend', 'Giant', 'Humanoid',
  'Monstrosity', 'Ooze', 'Plant', 'Undead',
] as const;
export type CreatureType = (typeof CREATURE_TYPES)[number];

export const DAMAGE_TYPES = [
  'Acid', 'Bludgeoning', 'Cold', 'Fire', 'Force', 'Lightning', 'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Radiant',
  'Slashing', 'Thunder',
] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

export type Nudge = -1 | 0 | 1;

export interface Attack {
  /** An area asks for a saving throw instead of an attack roll. */
  kind: 'melee' | 'ranged' | 'area';
  damageType: DamageType;
  /**
   * Of the damage that is usual at this danger. For an area that is as much as all the attacks of a turn, as
   * for a breath that needs a moment. One that it can use whenever it likes should be 'small'.
   */
  share: 'small' | 'usual' | 'big';
  /** Set by himself in the whole form, in place of what the danger gives. `dice` is a roll: see roll.ts. */
  own?: { toHit?: number; dc?: number; dice?: string };
  /** In feet, as is `feet`. */
  reach?: number;
  area?: { shape: 'cone' | 'line' | 'around'; feet: number };
  save?: Ability;
}

export interface Part {
  id: string;
  name: string;
  text: string;
  /** Recharge 5–6, 1/Day or 3/Day. Missing: whenever it likes. */
  often?: 'recharge' | 'once' | 'three';
  attack?: Attack;
}

export interface Monster {
  schemaVersion: 1;
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  /** What everyone sees. */
  look: string;
  /** Phineas's. */
  pitch: string;
  /** Only for the Dungeon Master. */
  secret: { truth: string; tell: string; wants: string };
  size: Size;
  type: CreatureType;
  danger: Danger;
  nudges: { tough: Nudge; hits: Nudge; armor: Nudge };
  /** What he has set himself, in place of what the danger gives. `hitPoints` is a roll: see roll.ts. */
  own: { armorClass?: number; hitPoints?: string; scores?: Partial<Record<Ability, number>>; attacks?: number };
  /** In feet. */
  speeds: { walk: number; fly?: number; swim?: number; climb?: number; burrow?: number };
  /** `hates` is what the rules call Vulnerabilities. */
  shrugsOff: { resists: DamageType[]; immune: DamageType[]; hates: DamageType[]; conditions: string[] };
  /** By id, such as 'perception'. */
  skills: string[];
  senses: string;
  languages: string;
  traits: Part[];
  actions: Part[];
  bonusActions: Part[];
  reactions: Part[];
}

// The forms keep within these and the longest texts of homebrew, so that a save is never refused.
/** The most traits, and the most of each kind of action. */
export const MOST_PARTS = 50;
export const HIGHEST_MONSTER_SCORE = 30;
export const FARTHEST = 999;
export const HIGHEST_BONUS = 99;
export const MOST_ATTACKS = 20;

const ABILITIES: readonly Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
/** So that a monster can never have the picture of a character, whose id is the key of that. */
const MONSTER_ID = /^mon-[A-Za-z0-9-]+$/;
const PART_ID = /^[A-Za-z0-9-]+$/;

export const newMonsterId = (): string => `mon-${crypto.randomUUID()}`;

export function newMonster(): Monster {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: newMonsterId(),
    createdAt: now,
    updatedAt: now,
    name: '',
    look: '',
    pitch: '',
    secret: { truth: '', tell: '', wants: '' },
    size: 'Medium',
    type: 'Beast',
    danger: '1/4',
    nudges: { tough: 0, hits: 0, armor: 0 },
    own: {},
    speeds: { walk: 30 },
    shrugsOff: { resists: [], immune: [], hates: [], conditions: [] },
    skills: [],
    senses: '',
    languages: '',
    traits: [],
    actions: [],
    bonusActions: [],
    reactions: [],
  };
}

/** A second one just like it, to change. */
export function duplicateMonster(m: Monster): Monster {
  const { id, createdAt, updatedAt } = newMonster();
  const end = ' (copy)';
  // "(copy)" alone is not a name, and a longer one than this could not be saved.
  const name = m.name.trim() && m.name.slice(0, LONGEST_NAME - end.length) + end;
  return { ...structuredClone(m), id, createdAt, updatedAt, name };
}

/**
 * Checks untrusted data and builds a fresh monster from the fields it knows. Any new field, and any new
 * value in one of the lists above, must raise `schemaVersion`: an older copy of the app would drop the one
 * and call the other damaged.
 */
export function parseMonster(raw: unknown): Monster | 'invalid' | 'newer' {
  if (!isObject(raw)) return 'invalid';
  const { schemaVersion } = raw;
  // Checked first: a later version may have changed any other field.
  if (typeof schemaVersion === 'number' && Number.isInteger(schemaVersion) && schemaVersion > 1) return 'newer';
  if (schemaVersion !== 1) return 'invalid';
  try {
    return monster(raw);
  } catch (error) {
    if (error instanceof Damaged) return 'invalid';
    throw error;
  }
}

class Damaged extends Error {}

// Each of these returns a fresh copy of what it checks, or throws `Damaged`.

type Read<T> = (raw: unknown) => T;

function check<T>(ok: boolean, value: unknown): T {
  if (!ok) throw new Damaged();
  return value as T;
}

const object: Read<Record<string, unknown>> = (raw) => check(isObject(raw), raw);
const string = (longest: number): Read<string> => (raw) => check(typeof raw === 'string' && raw.length <= longest, raw);
const name = string(LONGEST_NAME);
const text = string(LONGEST_TEXT);
const date: Read<string> = (raw) => check(isDate(raw), raw);
const id = (pattern: RegExp): Read<string> => (raw) => check(pattern.test(name(raw)), raw);
const whole = (least: number, most: number): Read<number> => (raw) =>
  check(Number.isInteger(raw) && (raw as number) >= least && (raw as number) <= most, raw);
const oneOf = <T>(known: readonly T[]): Read<T> => (raw) => check(known.includes(raw as T), raw);
const roll: Read<string> = (raw) => check(typeof raw === 'string' && readRoll(raw) !== null, raw);
const optional = <T>(raw: unknown, read: Read<T>): T | undefined => (raw === undefined ? undefined : read(raw));

function list<T>(raw: unknown, read: Read<T>, most = LONGEST_LIST): T[] {
  if (!Array.isArray(raw) || raw.length > most) throw new Damaged();
  // Array.from turns holes into undefined, which map() would otherwise skip.
  return Array.from(raw, (entry) => read(entry));
}

/** Without the fields that are undefined. */
export const present = <T extends object>(fields: T): T =>
  Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as T;

const nudge = oneOf<Nudge>([-1, 0, 1]);
const feet = whole(0, FARTHEST);
const damageType = oneOf(DAMAGE_TYPES);
const skill = oneOf(SKILLS.map((s) => s.id));

const attack: Read<Attack> = (raw) => {
  const a = object(raw);
  return present({
    kind: oneOf<Attack['kind']>(['melee', 'ranged', 'area'])(a.kind),
    damageType: damageType(a.damageType),
    share: oneOf<Attack['share']>(['small', 'usual', 'big'])(a.share),
    own: optional(a.own, (value) => {
      const own = object(value);
      return present({
        toHit: optional(own.toHit, whole(-HIGHEST_BONUS, HIGHEST_BONUS)),
        dc: optional(own.dc, whole(0, HIGHEST_BONUS)),
        dice: optional(own.dice, roll),
      });
    }),
    reach: optional(a.reach, feet),
    area: optional(a.area, (value) => {
      const area = object(value);
      return {
        shape: oneOf<NonNullable<Attack['area']>['shape']>(['cone', 'line', 'around'])(area.shape),
        feet: feet(area.feet),
      };
    }),
    save: optional(a.save, oneOf(ABILITIES)),
  });
};

const part: Read<Part> = (raw) => {
  const p = object(raw);
  return present({
    id: id(PART_ID)(p.id),
    name: name(p.name),
    text: text(p.text),
    often: optional(p.often, oneOf<NonNullable<Part['often']>>(['recharge', 'once', 'three'])),
    attack: optional(p.attack, attack),
  });
};

const scores: Read<Partial<Record<Ability, number>>> = (raw) => {
  const s = object(raw);
  const known = ABILITIES.map((ability) => [ability, optional(s[ability], whole(1, HIGHEST_MONSTER_SCORE))]);
  return present(Object.fromEntries(known));
};

function monster(m: Record<string, unknown>): Monster {
  const [secret, nudges, own, speeds, shrugsOff] = [m.secret, m.nudges, m.own, m.speeds, m.shrugsOff].map(object) as [
    Record<string, unknown>, Record<string, unknown>, Record<string, unknown>, Record<string, unknown>,
    Record<string, unknown>,
  ];
  const parts = (raw: unknown) => list(raw, part, MOST_PARTS);
  const read: Monster = {
    schemaVersion: 1,
    id: id(MONSTER_ID)(m.id),
    createdAt: date(m.createdAt),
    updatedAt: date(m.updatedAt),
    name: name(m.name),
    look: text(m.look),
    pitch: text(m.pitch),
    secret: { truth: text(secret.truth), tell: text(secret.tell), wants: text(secret.wants) },
    size: oneOf(SIZES)(m.size),
    type: oneOf(CREATURE_TYPES)(m.type),
    danger: oneOf(DANGERS)(m.danger),
    nudges: { tough: nudge(nudges.tough), hits: nudge(nudges.hits), armor: nudge(nudges.armor) },
    own: present({
      armorClass: optional(own.armorClass, whole(0, HIGHEST_BONUS)),
      hitPoints: optional(own.hitPoints, roll),
      scores: optional(own.scores, scores),
      attacks: optional(own.attacks, whole(0, MOST_ATTACKS)),
    }),
    speeds: present({
      walk: feet(speeds.walk),
      fly: optional(speeds.fly, feet),
      swim: optional(speeds.swim, feet),
      climb: optional(speeds.climb, feet),
      burrow: optional(speeds.burrow, feet),
    }),
    shrugsOff: {
      resists: list(shrugsOff.resists, damageType),
      immune: list(shrugsOff.immune, damageType),
      hates: list(shrugsOff.hates, damageType),
      conditions: list(shrugsOff.conditions, name),
    },
    skills: list(m.skills, skill),
    senses: name(m.senses),
    languages: name(m.languages),
    traits: parts(m.traits),
    actions: parts(m.actions),
    bonusActions: parts(m.bonusActions),
    reactions: parts(m.reactions),
  };
  const ids = partsOf(read).map((p) => p.id);
  if (new Set(ids).size !== ids.length) throw new Damaged();
  return read;
}

export const monsterName = (m: Monster): string => m.name.trim() || 'Unnamed monster';

/** Everything that it has and does. */
export const partsOf = (m: Monster): Part[] => [...m.traits, ...m.actions, ...m.bonusActions, ...m.reactions];
