// The homebrew this window knows of: what it last read, with what it has changed since. Kept outside
// the screens so that all of them, and the library, see the same.

import { removeHomebrew, saveHomebrew, type Loaded } from '../storage/db';
import type { Homebrew } from '../homebrew/model';
import { createKeeper } from './keeper';

/** As stored, as far as this window knows. */
let stored: Homebrew[] = [];
/** None has ever been read, because every try has failed. */
let unopened = false;
let everRead = false;
/** Goes up each time this window stores or deletes some. */
let changes = 0;
const listeners = new Set<() => void>();

const tell = () => listeners.forEach((listener) => listener());

const without = (id: string) => stored.filter((h) => h.id !== id);

/** The homebrew editor saves through this, as the sheet does through unsaved.ts. */
export const homebrewKeeper = createKeeper<Homebrew>({
  // `stored` is updated before the keeper lets go of the change, so it is never missing from both.
  async save(h) {
    await saveHomebrew(h);
    stored = [...without(h.id), h];
    changes++;
  },
  async remove(id) {
    await removeHomebrew(id);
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
    stored = [...loaded.homebrew, ...stored.filter((h) => !accounted.has(h.id))];
    everRead = true;
  }
  unopened = !everRead;
  homebrewKeeper.deletedElsewhere(loaded.goneHomebrew);
  tell();
}

/** The database could not be read at all. */
export function readFailed(): void {
  unopened = !everRead;
  tell();
}

export interface HeldHomebrew {
  /** Newest first, with unsaved changes on top. */
  items: Homebrew[];
  unopened: boolean;
}

export const heldHomebrew = (): HeldHomebrew => ({ items: homebrewKeeper.withUnsaved(stored), unopened });

/** Has `listener` called whenever `heldHomebrew` may have changed. */
export function onHomebrew(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** For tests, which share this module. */
export function resetHomebrew(): void {
  homebrewKeeper.reset();
  stored = [];
  unopened = everRead = false;
}
