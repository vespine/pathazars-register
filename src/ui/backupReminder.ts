// How much would be lost if the device were cleared now.

import type { Loaded, Meta } from '../storage/db';

/**
 * How many characters and homebrew changed after the last full backup or are listed as loaded from a
 * file since, or all of them if there is no full backup.
 */
export function changedSince(last: string | null, loaded: Loaded, loadedSince: string[] = []): number {
  const listed = new Set(loadedSince);
  const all = [...loaded.characters, ...loaded.homebrew];
  return all.filter((record) => last === null || record.updatedAt > last || listed.has(record.id)).length;
}

/** The note for the roll, or null if there is nothing to say. */
export function reminder({ lastFullBackup, loadedSince }: Meta, loaded: Loaded): string | null {
  const changed = changedSince(lastFullBackup, loaded, loadedSince);
  if (changed === 0) return null;
  if (lastFullBackup === null) return "You haven't made a full backup yet.";
  const things = changed === 1 ? '1 thing has' : `${changed} things have`;
  return `${things} changed since your last full backup.`;
}
