// What the content tests share for looking things up in an item.
import type { Choice, ContentItem } from '../rules/types';

export const feature = (item: ContentItem, id: string) => item.features.find((f) => f.id === id)!;
export const choicesOf = (item: ContentItem): Choice[] => [
  ...item.choices,
  ...item.features.flatMap((f) => f.choices ?? []),
];
export const choice = (item: ContentItem, id: string) => choicesOf(item).find((c) => c.id === id)!;
export const names = (c: Choice) => c.options.map((o) => o.name);

/** A value at each level, from 1 to 20, that changes it, as [level, value]. */
export const steps = <T>(at: (level: number) => T) =>
  Array.from({ length: 20 }, (_, i) => [i + 1, at(i + 1)] as const).filter(([l, v]) => l === 1 || v !== at(l - 1));

/** Finds by id, so that a test does not depend on where an item is listed. */
export const byId = <T extends { id: string }>(items: T[], id: string): T => items.find((i) => i.id === id)!;
