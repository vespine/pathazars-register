// Which choices are active, and which of the stored picks count.

import type { Character } from '../character/model';
import { valueAt, type Choice, type ContentItem, type Feature, type Library } from './types';

export interface ActiveChoice {
  key: string;
  choice: Choice;
  count: number;
  /** The stored picks that count. */
  chosen: string[];
  /** Skill options already granted elsewhere. */
  unavailable: string[];
}

/** In level order; features of one level keep the order they are listed in. */
export const activeFeatures = (item: ContentItem, level: number): Feature[] =>
  item.features.filter((f) => f.level <= level).sort((a, b) => a.level - b.level);

interface Slot {
  key: string;
  choice: Choice;
  count: number;
}

const slot = (sourceId: string, choice: Choice, level: number): Slot => ({
  key: `${sourceId}:${choice.id}`,
  choice,
  count: valueAt(choice.count, level),
});

const slotsOf = (item: ContentItem, level: number): Slot[] =>
  [...item.choices, ...activeFeatures(item, level).flatMap((f) => f.choices ?? [])]
    .map((choice) => slot(item.id, choice, level))
    .filter((s) => s.count > 0);

/** How many times one option may be picked. Only boosts repeat. */
export const maxEach = ({ choice, count }: Pick<Slot, 'choice' | 'count'>): number =>
  choice.kind === 'abilityBoost' ? (choice.maxEach ?? count) : 1;

/** The first `count` usable picks. Storage is left as it is, so nothing is lost. */
function countedPicks(c: Character, open: Slot, granted?: Set<string>): string[] {
  const { key, choice, count } = open;
  const offered = new Set(choice.options.map((o) => o.id));
  const limit = maxEach(open);
  const chosen: string[] = [];
  for (const id of c.choices[key] ?? []) {
    if (chosen.length === count) break;
    const repeats = chosen.filter((p) => p === id).length;
    if (offered.has(id) && !granted?.has(id) && repeats < limit) chosen.push(id);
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
    const offered = lib.subclasses.filter((sub) => sub.classId === cls?.id);
    const options = offered.map(({ id, name }) => ({ id, name }));
    const filled = { ...s, choice: { ...s.choice, options } };
    const [picked] = countedPicks(c, filled);
    subclass ??= offered.find((sub) => sub.id === picked);
    return filled;
  });

  const slots = [
    ...(species ? slotsOf(species, c.level) : []),
    ...classSlots,
    ...(subclass ? slotsOf(subclass, c.level) : []),
    ...(background ? slotsOf(background, c.level) : []),
    ...lib.common.map((choice) => slot('common', choice, c.level)).filter((s) => s.count > 0),
  ];

  // Fixed skills are granted before any pick, then picks in order.
  const skills = new Set(background?.skills);
  const picked = slots.map((s) => {
    const isSkill = s.choice.kind === 'skill';
    const chosen = countedPicks(c, s, isSkill ? skills : undefined);
    if (isSkill) chosen.forEach((id) => skills.add(id));
    return { ...s, chosen };
  });

  const choices: ActiveChoice[] = picked.map((a) => ({
    ...a,
    unavailable:
      a.choice.kind === 'skill'
        ? a.choice.options.map((o) => o.id).filter((id) => skills.has(id) && !a.chosen.includes(id))
        : [],
  }));

  const sources = [species, cls, subclass, background].filter((item) => item !== undefined);

  return { species, cls, background, sources, choices, skills };
}
