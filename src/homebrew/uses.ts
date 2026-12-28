// What a character needs, and who uses an item.

import { isTakenBack, type Character } from '../character/model';
import { isHomebrewId, type Homebrew } from './model';

/** What it has picked in each choice of its class, one of which is the subclass. Not what he took back. */
const classPicks = (c: Character): string[][] =>
  Object.entries(c.choices).flatMap(([key, picks]) => (key.startsWith(`${c.classId}:`) ? [picks.filter((p) => !isTakenBack(p))] : []));

/** Its species, class and background, with everything picked in the class. */
const usedBy = (c: Character): (string | null)[] => [
  c.speciesId,
  c.classId,
  c.backgroundId,
  ...classPicks(c).flat(),
];

export const usersOf = (id: string, cs: Character[]): Character[] => cs.filter((c) => usedBy(c).includes(id));

/** The subclasses that belong to this class. A copy of it may offer them too, but they are not the copy's. */
export const subclassesOf = (classId: string, all: Homebrew[]): Homebrew[] =>
  all.filter((h) => h.kind === 'subclass' && h.item.classId === classId);

/** These items, then the classes that any subclasses among them belong to. */
export function withClasses(items: Homebrew[], all: Homebrew[]): Homebrew[] {
  const classIds = new Set(items.flatMap((h) => (h.kind === 'subclass' ? [h.item.classId] : [])));
  const had = new Set(items.map((h) => h.id));
  return [...items, ...all.filter((h) => classIds.has(h.id) && !had.has(h.id))];
}

/** A subclass brings its class, which may not be the character's: a copied class offers it too. */
export function neededBy(cs: Character[], all: Homebrew[]): Homebrew[] {
  const used = new Set(cs.flatMap(usedBy));
  const needed = new Set(withClasses(all.filter((h) => used.has(h.id)), all));
  return all.filter((h) => needed.has(h));
}

/** Whether this is a subclass of a homebrew class that is not among these. */
export const lacksClass = (homebrew: Homebrew[], h: Homebrew): boolean =>
  h.kind === 'subclass' && isHomebrewId(h.item.classId) && !homebrew.some(({ id }) => id === h.item.classId);

/**
 * Whether the character uses homebrew that is not among these, or a subclass whose class is not. A subclass
 * that is gone doesn't count while another is picked: it is kept only in case it comes back.
 */
export function missingFrom(homebrew: Homebrew[], c: Character): boolean {
  const here = (id: string) => !isHomebrewId(id) || homebrew.some((h) => h.id === id);
  const picked = classPicks(c).map((picks) => picks.find(here) ?? picks[0] ?? null);
  return [c.speciesId, c.classId, c.backgroundId, ...picked].some((id) => {
    if (id === null || !isHomebrewId(id)) return false;
    const item = homebrew.find((h) => h.id === id);
    return !item || lacksClass(homebrew, item);
  });
}
