// Changes to characters and monsters that are not yet known to be stored. The sheet saves through `keep`;
// screens read through `unsaved` and `withUnsaved`. keeper.ts has the workings, and heldHomebrew.ts is the
// same for homebrew. What concerns every kind is here.

import { useEffect, useState } from 'preact/hooks';
import type { Character } from '../character/model';
import type { Monster } from '../monsters/model';
import { loadAll, remove, removeMonster, save, saveMonster, type Loaded } from '../storage/db';
import { changesStored, heldHomebrew, homebrewKeeper, readFailed, resetHomebrew, takeIn } from './heldHomebrew';
import { createKeeper } from './keeper';

export const characterKeeper = createKeeper<Character>({ save: (c) => save(c), remove: (id) => remove(id) });

export const {
  keep, onSaveEverything, unsaved, hasFailed, withUnsaved, forget, revive, strike,
} = characterKeeper;

/** As last read or stored, for when they can't be read. */
let knownMonsters: Monster[] = [];
const otherMonsters = (id: string) => knownMonsters.filter((m) => m.id !== id);

export const monsterKeeper = createKeeper<Monster>({
  async save(m) {
    await saveMonster(m);
    knownMonsters = [...otherMonsters(m.id), m];
  },
  async remove(id) {
    await removeMonster(id);
    knownMonsters = otherMonsters(id);
  },
});

const keepers = [characterKeeper, monsterKeeper, homebrewKeeper];

/** Saves every change of any kind on every screen. Rejects if any cannot be saved. */
export async function saveEverything(): Promise<void> {
  await Promise.all(keepers.map((keeper) => keeper.saveEverything()));
}

let reads = 0;
let newestTakenIn = 0;

/**
 * Reads the database, with the unsaved changes on top. A deletion in another window beats a change
 * held here, so that change is dropped and never saved back. Homebrew read here goes to the library too.
 * If monsters can't be read, those last known stand, with `monstersFailed` set.
 */
export async function loadLatest(): Promise<Loaded> {
  const read = ++reads;
  const before = changesStored();
  let loaded: Loaded;
  try {
    loaded = await loadAll();
  } catch (error) {
    if (read > newestTakenIn) readFailed();
    throw error;
  }
  // Before anything is read again, or a save meanwhile could put a deleted character back.
  characterKeeper.deletedElsewhere(loaded.gone);
  monsterKeeper.deletedElsewhere(loaded.goneMonsters);
  // Homebrew stored here meanwhile may not be in what was read.
  if (changesStored() !== before) return loadLatest();
  // Reads can finish out of order.
  if (read > newestTakenIn) {
    newestTakenIn = read;
    takeIn(loaded);
    if (!loaded.monstersFailed) knownMonsters = loaded.monsters;
  }
  return {
    ...loaded,
    characters: withUnsaved(loaded.characters),
    homebrew: heldHomebrew().items,
    monsters: monsterKeeper.withUnsaved(loaded.monstersFailed ? knownMonsters : loaded.monsters),
  };
}

const anyFailed = () => keepers.some((keeper) => keeper.anyFailed());

/** Whether any change of any kind has failed to save, kept up to date. */
export function useAnyFailed(): boolean {
  const [any, setAny] = useState(anyFailed);
  useEffect(() => {
    const listener = () => setAny(anyFailed());
    const stops = keepers.map((keeper) => keeper.listen(listener));
    listener();
    return () => stops.forEach((stop) => stop());
  }, []);
  return any;
}

/** For tests, which share this module. */
export function reset(): void {
  characterKeeper.reset();
  monsterKeeper.reset();
  knownMonsters = [];
  resetHomebrew();
}
