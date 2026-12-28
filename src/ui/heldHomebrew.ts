// The homebrew this window knows of: what it last read, with what it has changed since. Kept outside
// the screens so that all of them, and the library, see the same.

import type { Homebrew } from '../homebrew/model';
import { itemName } from '../homebrew/onSheet';
import { noteDeletedClass, removeHomebrew, saveHomebrew, type Loaded } from '../storage/db';
import { createKeeper } from './keeper';

/** As stored, as far as this window knows. */
let stored: Homebrew[] = [];
/** The characters could be read, but no homebrew ever has been. If neither could, the screen says that instead. */
let unopened = false;
let everRead = false;
/** The last read did not get the homebrew. */
let failed = false;
/** Ids in `stored` that the database has since lost, so that this window has the only copies. */
let lost = new Set<string>();
/** Goes up each time this window stores or deletes some. */
let changes = 0;
/** Ids of stored homebrew that could not be read. */
let unreadable = new Set<string>();
const listeners = new Set<() => void>();

const tell = () => listeners.forEach((listener) => listener());

const without = (id: string) => stored.filter((h) => h.id !== id);

/** The homebrew editor saves through this, as the sheet does through unsaved.ts. */
export const homebrewKeeper = createKeeper<Homebrew>({
  // `stored` is updated before the keeper lets go of the change, so it is never missing from both.
  async save(h) {
    await saveHomebrew(h);
    stored = [...without(h.id), h];
    lost.delete(h.id);
    changes++;
  },
  async remove(id) {
    const h = heldHomebrew().items.find((held) => held.id === id);
    await removeHomebrew(id);
    // It is only a help, so the deletion stands without it.
    if (h?.kind === 'class') await noteDeletedClass(id, itemName(h.kind, h.item.name)).catch(() => {});
    stored = without(id);
    changes++;
  },
});
homebrewKeeper.listen(tell);

/** Compare before and after reading the database: a read that was overtaken by a change is out of date. */
export const changesStored = (): number => changes;

/** Takes in what was read. If the homebrew could not be, what is known already stands. */
export function takeIn(loaded: Loaded): void {
  if (!loaded.homebrewFailed) {
    const accounted = new Set([
      ...loaded.homebrew.map((h) => h.id), ...loaded.unreadableHomebrew.map((u) => u.id), ...loaded.goneHomebrew,
    ]);
    // Missing but not deleted: the database was wiped, and these are the only copies.
    const onlyHere = stored.filter((h) => !accounted.has(h.id));
    lost = new Set(onlyHere.map((h) => h.id));
    stored = [...loaded.homebrew, ...onlyHere];
    unreadable = new Set(loaded.unreadableHomebrew.map((u) => u.id));
    everRead = true;
  }
  failed = loaded.homebrewFailed;
  unopened = !everRead;
  homebrewKeeper.deletedElsewhere(loaded.goneHomebrew);
  tell();
}

/** Not even the characters could be read, which the screen says instead. */
export function readFailed(): void {
  unopened = false;
  failed = true;
  tell();
}

export interface HeldHomebrew {
  /** Newest first, with unsaved changes on top. */
  items: Homebrew[];
  unopened: boolean;
  /** Some may be missing or out of date, because the last try at reading them failed. */
  failed: boolean;
}

export const heldHomebrew = (): HeldHomebrew => ({ items: homebrewKeeper.withUnsaved(stored), unopened, failed });

/** Whether this window has the only copy, or the only copy of its latest version. */
export const onlyInMemory = (id: string): boolean => lost.has(id) || homebrewKeeper.unsaved(id) !== undefined;

/** Whether this is, or may be, stored homebrew that could not be read, so it must not be called deleted. */
export const couldNotOpen = (id: string): boolean => failed || unreadable.has(id);

/** Has `listener` called whenever `heldHomebrew` may have changed. */
export function onHomebrew(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** For tests, which share this module. */
export function resetHomebrew(): void {
  homebrewKeeper.reset();
  stored = [];
  unopened = everRead = failed = false;
  lost.clear();
  unreadable.clear();
}
