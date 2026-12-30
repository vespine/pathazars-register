// How much would be lost if the device were cleared now.

import type { Picture } from '../character/picture';
import type { Loaded, Meta } from '../storage/db';

/**
 * How many characters, with their pictures, and homebrew changed after the last full backup or are
 * listed as loaded from a file since, or all of them if there is no full backup.
 */
export function changedSince(
  last: string | null, loaded: Loaded, loadedSince: string[] = [], pictures: ReadonlyMap<string, Picture> = new Map(),
): number {
  if (last === null) return loaded.characters.length + loaded.homebrew.length;
  const listed = new Set(loadedSince);
  const changed = ({ id, updatedAt }: { id: string; updatedAt: string }) => updatedAt > last || listed.has(id);
  const newPicture = (id: string) => (pictures.get(id)?.updatedAt ?? '') > last;
  return (
    loaded.characters.filter((c) => changed(c) || newPicture(c.id)).length + loaded.homebrew.filter(changed).length
  );
}

/** The note for the roll, or null if there is nothing to say. */
export function reminder(
  { lastFullBackup, loadedSince }: Meta, loaded: Loaded, pictures: ReadonlyMap<string, Picture>,
): string | null {
  const changed = changedSince(lastFullBackup, loaded, loadedSince, pictures);
  if (changed === 0) return null;
  if (lastFullBackup === null) return "You haven't made a full backup yet.";
  const things = changed === 1 ? '1 thing has' : `${changed} things have`;
  return `${things} changed since your last full backup.`;
}
