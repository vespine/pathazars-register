// Characters on this device, in IndexedDB. Nothing else touches the database.

import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore } from 'idb';
import { newCharacter, parseCharacter, type Character } from '../character/model';

export interface Loaded {
  characters: Character[];
  unreadable: { id: string; reason: 'invalid' | 'newer' }[];
  /** Ids this window has seen stored that no longer are: another window deleted them. */
  gone: string[];
}

interface Schema extends DBSchema {
  characters: { key: string; value: Character };
}

type Store = IDBPObjectStore<Schema, ['characters'], 'characters', 'readwrite'>;

/** Every id this window knows to have been stored, so that a missing one can only have been deleted. */
const seen = new Set<string>();

let connection: Promise<IDBPDatabase<Schema>> | undefined;

/** The shared connection, opened on first use and again after it is lost. */
function open(): Promise<IDBPDatabase<Schema>> {
  if (connection) return connection;
  const opening: Promise<IDBPDatabase<Schema>> = openDB<Schema>('pathazar', 1, {
    upgrade(db) {
      // A new database, so the old one was wiped. Its characters are missing, not deleted.
      seen.clear();
      const store = db.createObjectStore('characters', { keyPath: 'id' });
      // Chromium often loses the first record ever put in a database if the page closes straight
      // after. So that this is never a character, a throwaway goes first. It is deleted before the
      // upgrade commits, so nothing can load it.
      const throwaway = { ...newCharacter(), id: 'throwaway' };
      // If the upgrade fails, openDB reports it.
      Promise.all([store.put(throwaway), store.delete(throwaway.id)]).catch(() => {});
    },
    // A newer version in another tab wants to upgrade: get out of its way.
    blocking() {
      forget(opening);
      void opening.then((db) => db.close());
    },
    terminated: () => forget(opening),
  });
  opening.catch(() => forget(opening)); // so that the next call tries again
  connection = opening;
  return opening;
}

/** Drops a lost connection, unless another has already taken its place. */
function forget(lost: Promise<IDBPDatabase<Schema>>): void {
  if (connection === lost) connection = undefined;
}

async function begin<Mode extends 'readonly' | 'readwrite'>(mode: Mode) {
  // Strict, so that a save reported as done survives a power cut.
  const options: IDBTransactionOptions = mode === 'readwrite' ? { durability: 'strict' } : {};
  const used = open();
  const db = await used;
  try {
    return db.transaction('characters', mode, options);
  } catch (error) {
    // The connection can die before its close event arrives. Reopen, once.
    if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error;
    forget(used);
    return (await open()).transaction('characters', mode, options);
  }
}

/** Runs the steps in one transaction, resolving once it has committed. */
async function write(steps: ((store: Store) => Promise<unknown>)[]): Promise<void> {
  const transaction = await begin('readwrite');
  const results: Promise<unknown>[] = [transaction.done];
  try {
    for (const step of steps) results.push(step(transaction.store));
    // Without this, closing the page now would undo the write.
    transaction.commit();
  } catch (error) {
    // A record that cannot be cloned throws here. Without this, the earlier ones would commit.
    transaction.abort();
    await Promise.allSettled(results);
    throw error;
  }
  await Promise.all(results);
}

/** Newest first. Rows that cannot be read are reported and left as they are. */
export async function loadAll(): Promise<Loaded> {
  const transaction = await begin('readonly');
  const known = [...seen];
  const [rows] = await Promise.all([transaction.store.getAll() as Promise<unknown[]>, transaction.done]);
  // Every stored row has an id, because it is the store's key.
  const ids = new Set(rows.map((row) => String((row as { id: unknown }).id)));
  const loaded: Loaded = { characters: [], unreadable: [], gone: known.filter((id) => !ids.has(id)) };
  ids.forEach((id) => seen.add(id));
  for (const row of rows) {
    const result = parseCharacter(row);
    if (result.ok) loaded.characters.push(result.value);
    else loaded.unreadable.push({ id: String((row as { id: unknown }).id), reason: result.reason });
  }
  loaded.characters.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return loaded;
}

export function save(c: Character): Promise<void> {
  return saveMany([c]);
}

/** All of them are saved, or none. */
export async function saveMany(cs: Character[]): Promise<void> {
  // A record loadAll would refuse must never replace a good copy.
  if (!cs.every((c) => parseCharacter(c).ok)) {
    throw new Error('A character is damaged and cannot be saved.');
  }
  await write(cs.map((c) => (store) => store.put(c)));
  cs.forEach((c) => seen.add(c.id));
}

export async function remove(id: string): Promise<void> {
  await write([(store) => store.delete(id)]);
  seen.delete(id);
}

/** Asks the browser not to clear the characters to free space. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false; // unsupported, or the browser failed
  }
}
