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
