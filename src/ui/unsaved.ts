// Changes that are not yet known to be stored, held in memory so that moving between screens never
// drops them. The sheet saves through `keep`; screens read through `unsaved` and `withUnsaved`.

import { useEffect, useState } from 'preact/hooks';
import type { Character } from '../character/model';
import { loadAll, remove, save, type Loaded } from '../storage/db';

const pending = new Map<string, Character>();
const failed = new Set<string>();
/** Deletes still under way. */
const striking = new Map<string, Promise<void>>();
/** Deleted ids, so that a save arriving late cannot bring one back. */
const struck = new Set<string>();
const listeners = new Set<() => void>();
/** Saves what an open sheet has not handed to `keep` yet. */
const flushes = new Set<() => Promise<void>>();

const tell = () => listeners.forEach((listener) => listener());

/** Saves the character, remembering it until that has worked. */
export function keep(c: Character): Promise<void> {
  if (struck.has(c.id)) return Promise.resolve();
  pending.set(c.id, c);
  const deletion = striking.get(c.id);
  // While a delete is running the change is only held. It is saved if the delete fails.
  const done = deletion
    ? deletion.catch(() => (pending.get(c.id) === c ? save(c) : undefined))
    : save(c);
  const settle = (ok: boolean) => {
    if (pending.get(c.id) !== c) return; // overtaken, or no longer wanted
    if (ok) forget(c.id);
    else failed.add(c.id);
    tell();
  };
  done.then(
    () => settle(true),
    () => settle(false),
  );
  return done;
}

/** Has `flush` called by `saveEverything`, until the returned function is called. */
export function onSaveEverything(flush: () => Promise<void>): () => void {
  flushes.add(flush);
  return () => void flushes.delete(flush);
}

/** Saves every change on every screen, trying failed ones again. Rejects if any cannot be saved. */
export async function saveEverything(): Promise<void> {
  await Promise.all([...flushes].map((flush) => flush()));
  await Promise.all([...pending.values()].map(keep));
}

/** The version still waiting to be stored, if there is one. */
export const unsaved = (id: string): Character | undefined => pending.get(id);

export const hasFailed = (id: string): boolean => failed.has(id);

/**
 * Reads the database, with the unsaved changes on top. A deletion in another window beats a change
 * held here, so that change is dropped and never saved back.
 */
export async function loadLatest(): Promise<Loaded> {
  const loaded = await loadAll();
  for (const id of loaded.gone) {
    struck.add(id);
    if (pending.has(id)) forget(id);
  }
  return { ...loaded, characters: withUnsaved(loaded.characters) };
}

/** The stored characters with the unsaved changes on top, newest first. */
export function withUnsaved(stored: Character[]): Character[] {
  const all = new Map(stored.map((c) => [c.id, c]));
  for (const c of pending.values()) all.set(c.id, c);
  return [...all.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Drops what is held for this id, because something else is now the truth. */
export function forget(id: string): void {
  pending.delete(id);
  failed.delete(id);
  tell();
}

/** It was found again, after an import, so it may be saved again. */
export function revive(id: string): void {
  struck.delete(id);
}

/** Deletes a character for good. Rejects, changing nothing, if that fails. */
export function strike(id: string): Promise<void> {
  const deletion = remove(id).then(
    () => {
      striking.delete(id);
      struck.add(id);
      forget(id);
    },
    (error: unknown) => {
      striking.delete(id);
      throw error;
    },
  );
  striking.set(id, deletion);
  return deletion;
}

/** Whether any change has failed to save, kept up to date. */
export function useAnyFailed(): boolean {
  const [any, setAny] = useState(failed.size > 0);
  useEffect(() => {
    const listener = () => setAny(failed.size > 0);
    listeners.add(listener);
    listener();
    return () => void listeners.delete(listener);
  }, []);
  return any;
}

/** For tests, which share this module. */
export function reset(): void {
  pending.clear();
  failed.clear();
  striking.clear();
  struck.clear();
  flushes.clear();
}
