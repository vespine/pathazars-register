// Which choices are active, and which of the stored picks count.

import type { Character } from '../character/model';
import { valueAt, type Ability, type Choice, type ContentItem, type Effect, type Feature, type Library, type Option } from './types';

/** An ability whose score is already at, or above, the highest that a boost can raise it to. */
export interface Topped {
  ability: Ability;
  /** Without what raises it past that. */
  score: number;
  /** One of this choice's own picks does nothing. */
  wasted: boolean;
}

export interface ActiveChoice {
  key: string;
  choice: Choice;
  count: number;
  /** The stored picks that count. */
  chosen: string[];
  /** Options already granted or taken elsewhere. */
  unavailable: string[];
  /** The key of the feature that offers it, unless it comes with the content item itself. */
  featureKey?: string;
  /** abilityBoost only, and set by `derive`: the scores it can't raise any further, if there are any. */
  topped?: Topped[];
}

/** In level order; features of one level keep the order they are listed in. */
export const activeFeatures = (item: ContentItem, level: number): Feature[] =>
  item.features.filter((f) => f.level <= level).sort((a, b) => a.level - b.level);

interface Slot {
  key: string;
  choice: Choice;
  count: number;
  featureKey?: string;
  /** Belongs to an option of another choice. */
  nested?: true;
  /** Set once its picks are worked out. */
  chosen?: string[];
}

function slotsFrom(prefix: string, choices: Choice[], level: number, rest: Partial<Slot> = {}): Slot[] {
  return choices
    .map((choice) => ({ ...rest, key: `${prefix}${choice.id}`, choice, count: valueAt(choice.count, level) }))
    .filter((s) => s.count > 0);
}

const slotsOf = (item: ContentItem, level: number): Slot[] => [
  ...slotsFrom(`${item.id}:`, item.choices, level),
  ...activeFeatures(item, level).flatMap((f) =>
    slotsFrom(`${item.id}:`, f.choices ?? [], level, { featureKey: `${item.id}:${f.id}` }),
  ),
];

/** The chosen options, in the order they are offered; a boost picked twice is there once. */
export const pickedOptions = ({ choice, chosen }: Pick<ActiveChoice, 'choice' | 'chosen'>): Option[] =>
  choice.options.filter((o) => chosen.includes(o.id));

/** The choices of a slot's chosen options. Those of a nested slot are ignored: one level deep only. */
const nestedSlots = (s: Slot, picked: Option[], level: number): Slot[] =>
  s.nested
    ? []
    : picked.flatMap((o) =>
        slotsFrom(`${s.key}/${o.id}/`, o.choices ?? [], level, {
          nested: true,
          ...(s.featureKey === undefined ? {} : { featureKey: s.featureKey }),
        }),
      );

/** The group of choices that never share an option, if it is in one. */
function groupOf({ kind, distinct }: Choice): string | undefined {
  if (kind === 'skill' || kind === 'language' || kind === 'expertise') return kind;
  // Prefixed, so that no name can join the groups above.
  return distinct === undefined ? undefined : `distinct:${distinct}`;
}

/** How a group remembers an option. Languages go by name, as those granted have no id. */
const tagOf = (choice: Choice, option: Option): string => (choice.kind === 'language' ? option.name : option.id);

/** How many times one option may be picked. Only boosts repeat. */
export const maxEach = ({ choice, count }: Pick<Slot, 'choice' | 'count'>): number =>
  choice.kind === 'abilityBoost' ? (choice.maxEach ?? count) : 1;

/** The first `count` usable picks. Storage is left as it is, so nothing is lost. */
function countedPicks(c: Character, open: Slot, taken: string[] = []): string[] {
  const { key, choice, count } = open;
  const offered = new Set(choice.options.map((o) => o.id));
  const limit = maxEach(open);
  const chosen: string[] = [];
  for (const id of c.choices[key] ?? []) {
    if (chosen.length === count) break;
    const repeats = chosen.filter((p) => p === id).length;
    if (offered.has(id) && !taken.includes(id) && repeats < limit) chosen.push(id);
  }
  return chosen;
}

/** The stored picks left out only because the level's count is already met. */
export function hiddenPicks(stored: string[], { chosen, count }: ActiveChoice): string[] {
  if (chosen.length < count) return [];
  let counted = 0;
  const end = stored.findIndex((id) => id === chosen[counted] && ++counted === count);
  return stored.slice(end + 1);
}

/**
 * What to store for a changed choice. Hidden picks follow a full list, so a higher level brings them
 * back. After an unfinished one they would step into the gap, so they are left out.
 */
export function withHidden(chosen: string[], hidden: string[], active: ActiveChoice): string[] {
  const limit = maxEach(active);
  const result = [...chosen];
  if (chosen.length < active.count) return result;
  for (const id of hidden) {
    if (result.filter((r) => r === id).length < limit) result.push(id);
  }
  return result;
}

/** The character's content, in the order it grants things, and the choices that go with it. */
export function resolve(c: Character, lib: Library) {
  const species = lib.species.find((s) => s.id === c.speciesId);
  const cls = lib.classes.find((k) => k.id === c.classId);
  const background = lib.backgrounds.find((b) => b.id === c.backgroundId);

  // A subclass choice has no options of its own, and its pick brings in more content.
  let subclass: Library['subclasses'][number] | undefined;
  const classSlots = (cls ? slotsOf(cls, c.level) : []).map((s) => {
    if (s.choice.kind !== 'subclass') return s;
    const offered = lib.subclasses.filter(
      ({ classId }) => classId === cls?.id || classId === cls?.subclassesFrom,
    );
    const options = offered.map(({ id, name }) => ({ id, name }));
    const filled = { ...s, choice: { ...s.choice, options } };
    const [picked] = countedPicks(c, filled);
    subclass ??= offered.find((sub) => sub.id === picked);
    return filled;
  });

  const slots: Slot[] = [
    ...(species ? slotsOf(species, c.level) : []),
    ...classSlots,
    ...(subclass ? slotsOf(subclass, c.level) : []),
    ...(background ? slotsOf(background, c.level) : []),
    ...slotsFrom('common:', lib.common, c.level),
  ];

  const sources = [species, cls, subclass, background].filter((item) => item !== undefined);
  const effects = sources.flatMap((item) => activeFeatures(item, c.level).flatMap((f) => f.effects ?? []));

  // What each group of choices has taken so far. Anything granted comes before any pick.
  const taken = new Map<string, Set<string>>();
  const take = (group: string, tags: string[] = []) => {
    const all = taken.get(group) ?? new Set();
    tags.forEach((tag) => all.add(tag));
    taken.set(group, all);
    return all;
  };
  const grant = (granted: Effect[]) => {
    for (const e of granted) {
      if (e.kind !== 'training') continue;
      take('skill', e.training.skills);
      take('language', e.training.languages);
    }
  };
  take('skill', background?.skills);
  take('language', lib.grantedLanguages);
  grant(effects);

  /** Works out the picks of the slots still open, in order, with the choices those picks open up. */
  const pickFrom = (kinds: (kind: Choice['kind']) => boolean) => {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      if (s.chosen || !kinds(s.choice.kind)) continue;
      const group = groupOf(s.choice);
      const already = group === undefined ? undefined : take(group);
      const blocked = s.choice.options.filter((o) => already?.has(tagOf(s.choice, o))).map((o) => o.id);
      s.chosen = countedPicks(c, s, blocked);
      const picked = pickedOptions({ choice: s.choice, chosen: s.chosen });
      if (group !== undefined) take(group, picked.map((o) => tagOf(s.choice, o)));
      const gained = picked.flatMap((o) => o.effects ?? []);
      effects.push(...gained);
      grant(gained);
      slots.splice(i + 1, 0, ...nestedSlots(s, picked, c.level));
    }
  };

  // An option may grant a skill or a language, and expertise needs every skill.
  pickFrom((kind) => kind !== 'skill' && kind !== 'language' && kind !== 'expertise');
  pickFrom((kind) => kind !== 'expertise');
  const skills = take('skill');
  const proficient = lib.skills.filter((s) => skills.has(s.id)).map(({ id, name }) => ({ id, name }));
  for (const s of slots) {
    if (s.choice.kind === 'expertise') s.choice = { ...s.choice, options: proficient };
  }
  pickFrom(() => true);

  const choices: ActiveChoice[] = slots.map(({ key, choice, count, featureKey, chosen = [] }) => {
    const group = groupOf(choice);
    const all = group === undefined ? undefined : take(group);
    const elsewhere = (o: Option) => all?.has(tagOf(choice, o)) && !chosen.includes(o.id);
    return {
      key,
      choice,
      count,
      chosen,
      unavailable: choice.options.filter(elsewhere).map((o) => o.id),
      ...(featureKey === undefined ? {} : { featureKey }),
    };
  });

  return { species, cls, background, sources, choices, skills, effects };
}
