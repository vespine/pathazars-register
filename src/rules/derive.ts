// The saved character plus the content gives everything the sheet shows.
// A number is null when something it needs is missing.

import { isScore, type Character } from '../character/model';
import { amount, holds, maxAmount, type Standing } from './amounts';
import { activeFeatures, pickedOptions, resolve, type ActiveChoice, type Topped } from './choices';
import { afterRest, castingsOf, restedSpells, spellsOf, type SheetCasting, type SheetSpell } from './spells';
import {
  stepAt,
  type Ability,
  type Armor,
  type Effect,
  type Feature,
  type Library,
  type Option,
  type Restored,
  type Spell,
  type Tracker,
} from './types';

export type { ActiveChoice, SheetCasting, SheetSpell };

export interface Hole {
  id: string;
  label: string;
  missing: number;
  choiceKey?: string;
}

/** With what each rest gives back at the character's level. */
export interface TrackerNow extends Tracker {
  shortRest: Restored;
  longRest: Restored;
}

export interface SheetFeature {
  key: string;
  sourceName: string;
  feature: Feature & { tracker?: TrackerNow };
  /** The column's value at this level, once it has one. */
  column?: { name: string; value: string };
  /** The chosen options of its choices that have text to read. */
  picks: Option[];
  /**
   * `used` is the uses spent, or where a counter stands. `max` is null for a counter with no limit,
   * and while the ability score that the maximum follows is missing. With no uses, there is no tracker.
   */
  tracker?: { key: string; max: number | null; used: number };
}

export interface Sheet {
  abilities: Record<
    Ability,
    { score: number | null; mod: number | null; save: number | null; saveProficient: boolean }
  >;
  skills: { id: string; name: string; ability: Ability; bonus: number | null; proficient: boolean; expert: boolean }[];
  proficiencyBonus: number;
  hpMax: number | null;
  currentHp: number | null;
  hitDice: string | null;
  ac: number | null;
  initiative: number | null;
  speed: number | null;
  size: string | null;
  /** From worn armour. */
  stealthDisadvantage: boolean;
  /** The Strength that worn armour needs, when he has less, and the speed it costs him in feet. */
  tooHeavy: { strength: number; speedLost: number } | null;
  proficiencies: { weapons: string[]; armor: string[]; tools: string[]; languages: string[] };
  /** What can be worn with training. Until a class is chosen, nothing rules anything out. */
  trained: { armor: Armor['category'][]; shields: boolean };
  equipment: string[];
  features: SheetFeature[];
  castings: SheetCasting[];
  /** By level, then by name. One that two sources give is there for each, as their abilities may differ. */
  spells: SheetSpell[];
  /** In his spellbook, but not prepared. By level, then by name. */
  book: Spell[];
  /** Whether he can cast the Rituals among those too. */
  ritualsFromBook: boolean;
  choices: ActiveChoice[];
  holes: Hole[];
}

const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ARMOR_CATEGORIES: Armor['category'][] = ['light', 'medium', 'heavy'];
export const MAX_SCORE = 20;
const UNARMORED_BASE = 10;
const SHIELD_AC = 2;
/** In armour that asks for more Strength than there is. */
const SPEED_LOST = 10;
const ARMOR_NAMES: Record<Armor['category'], string> = {
  light: 'Light armour',
  medium: 'Medium armour',
  heavy: 'Heavy armour',
};

type Mods = Record<Ability, number | null>;
type BonusTarget = Extract<Effect, { kind: 'bonus' }>['target'];

const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);
const unique = <T>(items: T[]): T[] => [...new Set(items)];
const plus = (mod: number | null, bonus: number) => (mod === null ? null : mod + bonus);

/** The chosen options of one kind of choice, in order. */
const picksOfKind = (choices: ActiveChoice[], kind: ActiveChoice['choice']['kind']) =>
  choices
    .filter((a) => a.choice.kind === kind)
    .flatMap((a) => a.chosen.flatMap((id) => a.choice.options.filter((o) => o.id === id)));

interface Raise {
  ability: string;
  value: number;
  max: number;
  /** The choice it was picked in. */
  key?: string;
}

const highest = ({ choice }: ActiveChoice): number => choice.max ?? MAX_SCORE;

/** Every raise, lowest cap first so that no raise with a higher cap is wasted. */
function raisesOf(choices: ActiveChoice[], effects: Effect[]): Raise[] {
  const boosts = choices
    .filter((a) => a.choice.kind === 'abilityBoost')
    .flatMap((a) => a.chosen.map((id) => ({ ability: id, value: 1, max: highest(a), key: a.key })));
  return [...boosts, ...effects.filter((e) => e.kind === 'ability')].sort((a, b) => a.max - b.max);
}

function raised(base: number | null, ability: Ability, raises: Raise[]): number | null {
  if (!isScore(base)) return null;
  return raises
    .filter((r) => r.ability === ability)
    // A score already above the cap stays where it is.
    .reduce((score, r) => Math.max(score, Math.min(score + r.value, r.max)), base);
}

/** The abilities that this choice offers and can't raise any further. */
function toppedOf(c: Character, active: ActiveChoice, raises: Raise[], scores: Mods): Topped[] {
  const max = highest(active);
  // What goes higher is added after these, so it takes nothing from them.
  const upToHere = raises.filter((r) => r.max <= max);
  return ABILITIES.filter((ability) => active.choice.options.some((o) => o.id === ability)).flatMap((ability) => {
    const reached = raised(c.baseScores[ability], ability, upToHere);
    if (reached === null || reached < max) return [];
    const own = upToHere.findIndex((r) => r.key === active.key && r.ability === ability);
    const without = upToHere.filter((_, i) => i !== own);
    const wasted = own >= 0 && raised(c.baseScores[ability], ability, without) === reached;
    return [{ ability, score: scores[ability] ?? reached, wasted }];
  });
}

function hitPoints(level: number, hitDie: number, fixedHp: number, con: number): number {
  return hitDie + con + (level - 1) * Math.max(1, fixedHp + con);
}

/** The best armour class that can be worked out, before bonuses. */
function baseAc(
  mods: Mods, dex: number, worn: Armor | undefined, holding: boolean, shield: number, effects: Effect[],
): number {
  if (worn) {
    // Heavy armour ignores Dexterity altogether, penalties included.
    return worn.base + (worn.maxDex === 0 ? 0 : Math.min(dex, worn.maxDex ?? dex)) + shield;
  }
  let best = UNARMORED_BASE + dex + shield;
  for (const effect of effects) {
    // Some don't work with a Shield in hand, trained or not.
    if (effect.kind !== 'unarmoredAc' || (holding && effect.shield === false)) continue;
    const values = effect.abilities.map((a) => mods[a]);
    if (values.every((v) => v !== null)) {
      const start = (effect.base ?? UNARMORED_BASE) + shield;
      best = Math.max(best, values.reduce((sum, v) => sum + v, start));
    }
  }
  return best;
}

function trackerMax({ max }: Tracker, standing: Standing): number | null {
  const following = maxAmount(max);
  const most = following && amount(following, standing);
  return most === null ? null : Math.max(most, 0);
}

const restoredAt = (rest: Tracker['shortRest'], level: number): Restored =>
  typeof rest === 'object' ? (stepAt(rest.byLevel, level) ?? 0) : rest;

/** Uses can't pass their maximum. A counter stays where he put it, even when its maximum drops. */
const trackerUsed = ({ mode }: Tracker, stored: number, max: number | null) =>
  mode === 'counter' || max === null ? Math.max(stored, 0) : clamp(stored, max);

export function derive(c: Character, lib: Library): Sheet {
  const { species, cls, background, sources, skills: proficientSkills, effects, casters, known, book, ...resolved } = resolve(c, lib);
  const proficiencyBonus = 2 + Math.floor((c.level - 1) / 4);

  const worn = lib.armor.find((a) => a.id === c.armorId);
  const training = effects.flatMap((e) => (e.kind === 'training' ? [e.training] : []));

  const raises = raisesOf(resolved.choices, effects);
  const scores = {} as Mods;
  for (const ability of ABILITIES) scores[ability] = raised(c.baseScores[ability], ability, raises);
  const choices = resolved.choices.map((a) => {
    const topped = a.choice.kind === 'abilityBoost' ? toppedOf(c, a, raises, scores) : [];
    return topped.length > 0 ? { ...a, topped } : a;
  });

  const mods = {} as Mods;
  for (const ability of ABILITIES) {
    const score = scores[ability];
    mods[ability] = score === null ? null : Math.floor((score - 10) / 2);
  }

  const standing: Standing = { level: c.level, proficiencyBonus, mods, worn };
  const bonus = (target: BonusTarget) =>
    effects.reduce(
      (sum, e) =>
        e.kind === 'bonus' && e.target === target && holds(e.when, worn, c.shield)
          ? sum + (amount(e.value, standing) ?? 0)
          : sum,
      0,
    );

  const saves = new Set([...(cls?.saves ?? []), ...training.flatMap((t) => t.saves ?? [])]);
  const everySave = bonus('saves');
  const abilities = {} as Sheet['abilities'];
  for (const ability of ABILITIES) {
    const mod = mods[ability];
    const saveProficient = saves.has(ability);
    abilities[ability] = {
      score: scores[ability],
      mod,
      save: plus(mod, (saveProficient ? proficiencyBonus : 0) + everySave),
      saveProficient,
    };
  }

  const features: SheetFeature[] = sources.flatMap((source) =>
    activeFeatures(source, c.level).map((feature) => {
      const { column } = feature;
      const tracker = feature.tracker && {
        ...feature.tracker,
        shortRest: restoredAt(feature.tracker.shortRest, c.level),
        longRest: restoredAt(feature.tracker.longRest, c.level),
      };
      const sheetFeature: SheetFeature = {
        key: `${source.id}:${feature.id}`,
        sourceName: source.name,
        feature: { ...feature, tracker },
        picks: choices
          .filter((a) => a.featureKey === `${source.id}:${feature.id}`)
          .flatMap(pickedOptions)
          .filter((o) => o.text),
      };
      const value = column && stepAt(column.values, c.level);
      if (column && value !== undefined) sheetFeature.column = { name: column.name, value };
      if (tracker) {
        const key = `${source.id}:${tracker.id}`;
        const max = trackerMax(tracker, standing);
        if (max !== 0 || tracker.mode === 'counter') sheetFeature.tracker = { key, max, used: trackerUsed(tracker, c.trackersUsed[key] ?? 0, max) };
      }
      return sheetFeature;
    }),
  );

  const experts = new Set(picksOfKind(choices, 'expertise').map((o) => o.id));
  const otherSkills = effects.some((e) => e.kind === 'halfProficiency') ? Math.floor(proficiencyBonus / 2) : 0;
  const skillBonus = (id: string) =>
    effects.reduce(
      (sum, e) => (e.kind === 'skillBonus' && e.skills.includes(id) ? sum + (amount(e.value, standing) ?? 0) : sum),
      0,
    );
  const skills = lib.skills.map(({ id, name, ability }) => {
    const proficient = proficientSkills.has(id);
    const expert = experts.has(id);
    const times = Number(proficient) + Number(expert);
    const training = times > 0 ? times * proficiencyBonus : otherSkills;
    return { id, name, ability, proficient, expert, bonus: plus(mods[ability], training + skillBonus(id)) };
  });

  const { dex, con } = mods;
  const hpMax =
    cls && con !== null
      ? Math.max(
          1,
          hitPoints(c.level, cls.hitDie, cls.fixedHp, con) +
            bonus('hpPerLevel') * c.level +
            bonus('hpMax'),
        )
      : null;

  const armorTraining = new Set([...(cls?.armor ?? []), ...training.flatMap((t) => t.armor ?? [])]);
  const armor = ARMOR_CATEGORIES.filter((a) => armorTraining.has(a));
  const shields = (cls?.shields ?? false) || training.some((t) => t.shields);
  const trained = cls ? { armor, shields } : { armor: ARMOR_CATEGORIES, shields: true };

  // A shield adds to Armour Class only with training.
  const shieldAc = c.shield && trained.shields ? SHIELD_AC : 0;
  const ac = dex === null ? null : baseAc(mods, dex, worn, c.shield, shieldAc, effects) + bonus('ac');

  // Some armour asks for a Strength score, so without one there is no telling what the speed is.
  const strength = worn?.strength;
  const strengthUnknown = strength !== undefined && scores.str === null;
  const tooHeavy =
    strength !== undefined && scores.str !== null && scores.str < strength ? { strength, speedLost: SPEED_LOST } : null;
  const speed =
    species && !strengthUnknown ? Math.max(0, species.speed + bonus('speed') - (tooHeavy?.speedLost ?? 0)) : null;

  const proficiencies = {
    weapons: unique([...(cls?.weapons ?? []), ...training.flatMap((t) => t.weapons ?? [])]),
    armor: [...armor.map((a) => ARMOR_NAMES[a]), ...(shields ? ['Shields'] : [])],
    tools: unique([
      ...(cls?.tools ?? []),
      ...(background?.tools ?? []),
      ...training.flatMap((t) => t.tools ?? []),
      ...picksOfKind(choices, 'tool').map((o) => o.name),
    ]),
    languages: unique([
      ...lib.grantedLanguages,
      ...training.flatMap((t) => t.languages ?? []),
      ...picksOfKind(choices, 'language').map((o) => o.name),
    ]),
  };

  const holes: Hole[] = [];
  const hole = (id: string, label: string, missing: number, choiceKey?: string) => {
    if (missing > 0) holes.push({ id, label, missing, ...(choiceKey ? { choiceKey } : {}) });
  };
  hole('name', 'Name', c.name.trim() ? 0 : 1);
  hole('species', 'Species', species ? 0 : 1);
  hole('class', 'Class', cls ? 0 : 1);
  hole('background', 'Background', background ? 0 : 1);
  hole('abilities', 'Ability scores', ABILITIES.filter((a) => scores[a] === null).length);
  for (const a of choices) if (!a.choice.optional) hole(a.key, a.choice.label, a.count - a.chosen.length, a.key);

  return {
    abilities,
    skills,
    proficiencyBonus,
    hpMax,
    currentHp: hpMax === null ? null : clamp(c.currentHp ?? hpMax, hpMax),
    hitDice: cls ? `${c.level}d${cls.hitDie}` : null,
    ac,
    initiative: plus(dex, bonus('initiative')),
    speed,
    size: effects.findLast((e) => e.kind === 'size')?.size || species?.size || null,
    stealthDisadvantage: worn?.stealthDisadvantage ?? false,
    tooHeavy,
    proficiencies,
    trained,
    equipment: picksOfKind(choices, 'equipment').map((o) => o.text ?? o.name),
    features,
    castings: castingsOf(casters, standing, c.trackersUsed),
    spells: spellsOf(known, standing, c.trackersUsed),
    book,
    ritualsFromBook: effects.some((e) => e.kind === 'ritualsFromBook'),
    choices,
    holes,
  };
}

/** The character after a rest. Only what belongs to the current sheet is touched. */
export function rest(c: Character, kind: 'short' | 'long', lib: Library): Character {
  // No prototype, as in the saved character model.
  const trackersUsed: Character['trackersUsed'] = Object.assign(Object.create(null), c.trackersUsed);
  const sheet = derive(c, lib);
  for (const { feature, tracker } of sheet.features) {
    if (!feature.tracker || !tracker) continue;
    const restored = kind === 'short' ? feature.tracker.shortRest : feature.tracker.longRest;
    if (restored === 0) continue;
    trackersUsed[tracker.key] = afterRest(tracker.used, restored);
  }
  const { sources, freeSources } = resolve(c, lib);
  const itemIds = sources.map((s) => s.id);
  const { castings, spells } = sheet;
  Object.assign(trackersUsed, restedSpells(c.trackersUsed, kind, { castings, spells, freeSources, itemIds }));
  return { ...c, trackersUsed, currentHp: kind === 'long' ? null : c.currentHp };
}
