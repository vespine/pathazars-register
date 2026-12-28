// Which counters are shown with the spells, for those who use them turn by turn beside their slots.

import type { Sheet, SheetFeature } from '../../rules/derive';

/** Whether it belongs to this item. The keys of what an item has start with its id. */
const isOf = (itemId: string, { key }: { key: string }): boolean => key.startsWith(`${itemId}:`);

/** The class's and subclass's features whose uses go in the Spells panel: all that have some, once the class itself has slots. */
export function countedWithSpells({ castings, choices, features }: Sheet, classId: string | null): SheetFeature[] {
  if (classId === null || !castings.some((c) => isOf(classId, c) && c.slots.length > 0)) return [];
  const subclassIds = choices.filter((a) => a.choice.kind === 'subclass').flatMap((a) => a.chosen);
  return features.filter((f) => f.tracker && [classId, ...subclassIds].some((id) => isOf(id, f)));
}
