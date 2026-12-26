// The saved character plus the content gives everything the sheet shows.
// A number is null when something it needs is missing.

import { isScore, type Character } from '../character/model';
import { activeFeatures, resolve, type ActiveChoice } from './choices';
import {
  valueAt,
  type Ability,
  type Armor,
  type Effect,
  type Feature,
  type Library,
  type Tracker,
} from './types';

export type { ActiveChoice };

export interface Hole {
  id: string;
  label: string;
  missing: number;
  choiceKey?: string;
}

export interface SheetFeature {
  key: string;
  sourceName: string;
  feature: Feature;
  tracker?: { key: string; max: number; used: number };
}

export interface Sheet {
  abilities: Record<
    Ability,
    { score: number | null; mod: number | null; save: number | null; saveProficient: boolean }
  >;
  skills: { id: string; name: string; ability: Ability; bonus: number | null; proficient: boolean }[];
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
  proficiencies: { weapons: string[]; armor: string[]; tools: string[]; languages: string[] };
  equipment: string[];
  features: SheetFeature[];
  choices: ActiveChoice[];
  holes: Hole[];
}

const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const MAX_SCORE = 20;
const SHIELD_AC = 2;
const ARMOR_NAMES: Record<Armor['category'], string> = {
  light: 'Light armour',
  medium: 'Medium armour',
  heavy: 'Heavy armour',
};

type Mods = Record<Ability, number | null>;
type BonusTarget = Extract<Effect, { kind: 'bonus' }>['target'];

const clamp = (n: number, max: number) => Math.min(Math.max(n, 0), max);
const plus = (mod: number | null, bonus: number) => (mod === null ? null : mod + bonus);

/** The chosen options of one kind of choice, in order. */
const picksOfKind = (choices: ActiveChoice[], kind: ActiveChoice['choice']['kind']) =>
  choices
    .filter((a) => a.choice.kind === kind)
    .flatMap((a) => a.chosen.flatMap((id) => a.choice.options.filter((o) => o.id === id)));

/** Base scores plus boosts. Boosts only add, so capping each one makes their order immaterial. */
function scoresOf(c: Character, choices: ActiveChoice[]): Mods {
  const boosts = picksOfKind(choices, 'abilityBoost');
  const scores = {} as Mods;
  for (const ability of ABILITIES) {
    const base = c.baseScores[ability];
    scores[ability] = isScore(base)
      ? boosts
          .filter((o) => o.id === ability)
          .reduce((score) => Math.min(score + 1, MAX_SCORE), base)
      : null;
  }
  return scores;
}

function hitPoints(level: number, hitDie: number, fixedHp: number, con: number): number {
  return hitDie + con + (level - 1) * Math.max(1, fixedHp + con);
}

/** The best armour class that can be worked out, before shield and bonuses. */
function baseAc(mods: Mods, dex: number, worn: Armor | undefined, effects: Effect[]): number {
  if (worn) {
    // Heavy armour ignores Dexterity altogether, penalties included.
    return worn.base + (worn.maxDex === 0 ? 0 : Math.min(dex, worn.maxDex ?? dex));
  }
  let best = 10 + dex;
  for (const effect of effects) {
    if (effect.kind !== 'unarmoredAc') continue;
    const values = effect.abilities.map((a) => mods[a]);
    if (values.every((v) => v !== null)) {
      best = Math.max(best, values.reduce((sum, v) => sum + v, 10));
    }
  }
  return best;
}

const trackerMax = (tracker: Tracker, level: number, proficiencyBonus: number) =>
  tracker.max === 'proficiencyBonus' ? proficiencyBonus : valueAt(tracker.max, level);

export function derive(c: Character, lib: Library): Sheet {
  const { species, cls, background, sources, choices, skills: proficientSkills } = resolve(c, lib);
  const proficiencyBonus = 2 + Math.floor((c.level - 1) / 4);

  const features: SheetFeature[] = sources.flatMap((source) =>
    activeFeatures(source, c.level).map((feature) => {
      const sheetFeature = { key: `${source.id}:${feature.id}`, sourceName: source.name, feature };
      const { tracker } = feature;
      if (!tracker) return sheetFeature;
      const key = `${source.id}:${tracker.id}`;
      const max = trackerMax(tracker, c.level, proficiencyBonus);
      return { ...sheetFeature, tracker: { key, max, used: clamp(c.trackersUsed[key] ?? 0, max) } };
    }),
  );
  const effects = features.flatMap((f) => f.feature.effects ?? []);
  const bonus = (target: BonusTarget) =>
    effects.reduce((sum, e) => (e.kind === 'bonus' && e.target === target ? sum + e.value : sum), 0);

  const scores = scoresOf(c, choices);
  const mods = {} as Mods;
  const abilities = {} as Sheet['abilities'];
  for (const ability of ABILITIES) {
    const score = scores[ability];
    const mod = score === null ? null : Math.floor((score - 10) / 2);
    const saveProficient = cls?.saves.includes(ability) ?? false;
    mods[ability] = mod;
    abilities[ability] = {
      score,
      mod,
      save: plus(mod, saveProficient ? proficiencyBonus : 0),
      saveProficient,
    };
  }

  const skills = lib.skills.map(({ id, name, ability }) => {
    const proficient = proficientSkills.has(id);
    return { id, name, ability, proficient, bonus: plus(mods[ability], proficient ? proficiencyBonus : 0) };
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

  const worn = lib.armor.find((a) => a.id === c.armorId);
  // A shield helps only with training. Until a class is chosen, nothing rules it out.
  const shieldAc = c.shield && (cls?.shields ?? true) ? SHIELD_AC : 0;
  const ac =
    dex === null
      ? null
      : baseAc(mods, dex, worn, effects) + shieldAc + bonus('ac');

  const proficiencies = {
    weapons: [...(cls?.weapons ?? [])],
    armor: [...(cls?.armor.map((a) => ARMOR_NAMES[a]) ?? []), ...(cls?.shields ? ['Shields'] : [])],
    tools: [...(background?.tools ?? []), ...picksOfKind(choices, 'tool').map((o) => o.name)],
    languages: [...lib.grantedLanguages, ...picksOfKind(choices, 'language').map((o) => o.name)],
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
  for (const a of choices) hole(a.key, a.choice.label, a.count - a.chosen.length, a.key);

  return {
    abilities,
    skills,
    proficiencyBonus,
    hpMax,
    currentHp: hpMax === null ? null : clamp(c.currentHp ?? hpMax, hpMax),
    hitDice: cls ? `${c.level}d${cls.hitDie}` : null,
    ac,
    initiative: plus(dex, bonus('initiative')),
    speed: species ? species.speed + bonus('speed') : null,
    size: species?.size ?? null,
    stealthDisadvantage: worn?.stealthDisadvantage ?? false,
    proficiencies,
    equipment: picksOfKind(choices, 'equipment').map((o) => o.text ?? o.name),
    features,
    choices,
    holes,
  };
}

/** The character after a rest. Only trackers on the current sheet are touched. */
export function rest(c: Character, kind: 'short' | 'long', lib: Library): Character {
  // No prototype, as in the saved character model.
  const trackersUsed: Character['trackersUsed'] = Object.assign(Object.create(null), c.trackersUsed);
  for (const { feature, tracker } of derive(c, lib).features) {
    if (!feature.tracker || !tracker) continue;
    const restored = kind === 'short' ? feature.tracker.shortRest : feature.tracker.longRest;
    if (restored === 0) continue;
    trackersUsed[tracker.key] = restored === 'all' ? 0 : Math.max(0, tracker.used - restored);
  }
  return { ...c, trackersUsed, currentHp: kind === 'long' ? null : c.currentHp };
}
