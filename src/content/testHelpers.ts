// What the content tests share for looking things up in an item.
import type { Choice, ContentItem } from '../rules/types';

export const feature = (item: ContentItem, id: string) => item.features.find((f) => f.id === id)!;
export const choicesOf = (item: ContentItem): Choice[] => [
  ...item.choices,
  ...item.features.flatMap((f) => f.choices ?? []),
];
export const choice = (item: ContentItem, id: string) => choicesOf(item).find((c) => c.id === id)!;
export const names = (c: Choice) => c.options.map((o) => o.name);

/** Finds by id, so that a test does not depend on where an item is listed. */
export const byId = <T extends { id: string }>(items: T[], id: string): T => items.find((i) => i.id === id)!;
