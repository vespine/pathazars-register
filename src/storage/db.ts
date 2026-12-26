// Characters on this device, in IndexedDB. Nothing else touches the database.

import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore } from 'idb';
import { parseCharacter, type Character } from '../character/model';

export interface Loaded {
  characters: Character[];
  unreadable: { id: string; reason: 'invalid' | 'newer' }[];
}

interface Schema extends DBSchema {
  characters: { key: string; value: Character };
}

type Store = IDBPObjectStore<Schema, ['characters'], 'characters', 'readwrite'>;

let connection: Promise<IDBPDatabase<Schema>> | undefined;

/** The shared connection, opened on first use and again after it is lost. */
function open(): Promise<IDBPDatabase<Schema>> {
  if (connection) return connection;
  const opening: Promise<IDBPDatabase<Schema>> = openDB<Schema>('pathazar', 1, {
    upgrade(db) {
      db.createObjectStore('characters', { keyPath: 'id' });
    },
    // A newer version in another tab wants to upgrade: get out of its way.
    blocking() {
      forget();
      void opening.then((db) => db.close());
    },
    terminated: () => forget(),
  });
  const forget = () => {
    if (connection === opening) connection = undefined;
  };
  opening.catch(forget); // so that the next call tries again
  connection = opening;
  return opening;
}

/** Runs the steps in one transaction, resolving once it has committed. */
async function write(steps: ((store: Store) => Promise<unknown>)[]): Promise<void> {
  const transaction = (await open()).transaction('characters', 'readwrite');
  const results: Promise<unknown>[] = [transaction.done];
  try {
    for (const step of steps) results.push(step(transaction.store));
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
  const rows: unknown[] = await (await open()).getAll('characters');
  const loaded: Loaded = { characters: [], unreadable: [] };
  for (const row of rows) {
    const result = parseCharacter(row);
    if (result.ok) loaded.characters.push(result.value);
    // Every stored row has an id, because it is the store's key.
    else loaded.unreadable.push({ id: String((row as { id: unknown }).id), reason: result.reason });
  }
  loaded.characters.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return loaded;
}

export function save(c: Character): Promise<void> {
  return saveMany([c]);
}

/** All of them are saved, or none. */
export function saveMany(cs: Character[]): Promise<void> {
  return write(cs.map((c) => (store) => store.put(c)));
}

export function remove(id: string): Promise<void> {
  return write([(store) => store.delete(id)]);
}

/** Asks the browser not to clear the characters to free space. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false; // unsupported, or the browser failed
  }
}
