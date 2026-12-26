// How much would be lost if the device were cleared now.

import type { Loaded } from '../storage/db';

/** How many characters and homebrew changed after the last full backup, or all of them if there is none. */
export function changedSince(last: string | null, loaded: Loaded): number {
  const all = [...loaded.characters, ...loaded.homebrew];
  return all.filter((record) => last === null || record.updatedAt > last).length;
}

/** The note for the roll, or null if there is nothing to say. */
export function reminder(last: string | null, loaded: Loaded): string | null {
  const changed = changedSince(last, loaded);
  if (changed === 0) return null;
  if (last === null) return "You haven't made a full backup yet.";
  const things = changed === 1 ? '1 thing has' : `${changed} things have`;
  return `${things} changed since your last full backup.`;
}
