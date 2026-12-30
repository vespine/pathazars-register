// What the guide has to pick from, each with what it is for in play and the old lives it suits.

import { byTags } from '../tags';
import type { StoryTag } from './story';

export interface Offer {
  id: string;
  name: string;
  /** One line for the card. Ours, but true to the rules. */
  about: string;
  tags: StoryTag[];
}

/** By the id of what it is about. */
export type Words = Record<string, readonly [about: string, ...tags: StoryTag[]]>;

/** The names come from the content. */
export function offersOf(items: { id: string; name: string }[], words: Words): Offer[] {
  return items.map(({ id, name }) => {
    const [about, ...tags] = words[id]!;
    return { id, name, about, tags };
  });
}

/** Those that share the most tags first, otherwise in the order given. */
export const offersFor = <O extends { tags: StoryTag[] }>(offers: O[], tags: StoryTag[]): { fitting: O[]; others: O[] } =>
  byTags(offers, tags);

/** How many of all sorts to begin with, when nothing is known about the old life. */
const A_FEW = 6;

/** Those to show first and those to keep behind a button. Never nothing, and never all of a long list. */
export function offersToShow<O extends { tags: StoryTag[] }>(offers: O[], tags: StoryTag[]): { fitting: O[]; others: O[] } {
  const sorted = offersFor(offers, tags);
  if (sorted.fitting.length > 0) return sorted;
  const every = Math.ceil(offers.length / A_FEW);
  return { fitting: offers.filter((_, i) => i % every === 0), others: offers.filter((_, i) => i % every !== 0) };
}
