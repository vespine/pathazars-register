// Changes to characters that are not yet known to be stored. The sheet saves through `keep`; screens
// read through `unsaved` and `withUnsaved`. keeper.ts has the workings.

import { useEffect, useState } from 'preact/hooks';
import type { Character } from '../character/model';
import { loadAll, remove, save, type Loaded } from '../storage/db';
import { createKeeper } from './keeper';

const characters = createKeeper<Character>({ save: (c) => save(c), remove: (id) => remove(id) });

export const {
  keep, onSaveEverything, saveEverything, unsaved, hasFailed, withUnsaved, forget, revive, strike, reset,
} = characters;

/**
 * Reads the database, with the unsaved changes on top. A deletion in another window beats a change
 * held here, so that change is dropped and never saved back.
 */
export async function loadLatest(): Promise<Loaded> {
  const loaded = await loadAll();
  characters.deletedElsewhere(loaded.gone);
  return { ...loaded, characters: withUnsaved(loaded.characters) };
}

/** Whether any change has failed to save, kept up to date. */
export function useAnyFailed(): boolean {
  const [any, setAny] = useState(characters.anyFailed);
  useEffect(() => {
    const listener = () => setAny(characters.anyFailed());
    const stop = characters.listen(listener);
    listener();
    return stop;
  }, []);
  return any;
}
