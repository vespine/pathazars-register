// Characters, monsters, the pictures of both, and homebrew on this device, in IndexedDB. Nothing else touches
// the database.

import { openDB, type DBSchema, type IDBPDatabase, type IDBPObjectStore, type IDBPTransaction, type StoreNames } from 'idb';
import { isDate, newCharacter, parseCharacter, type Character } from '../character/model';
import { parsePicture, type Picture } from '../character/picture';
import { newHomebrew, parseHomebrew, type Homebrew } from '../homebrew/model';
import { parseMonster, type Monster } from '../monsters/model';

export interface Unreadable {
  id: string;
  reason: 'invalid' | 'newer';
}

export interface Loaded {
  characters: Character[];
  unreadable: Unreadable[];
  /** Ids this window has seen stored that no longer are: another window deleted them. */
  gone: string[];
  homebrew: Homebrew[];
  unreadableHomebrew: Unreadable[];
  goneHomebrew: string[];
  /** None of the homebrew could be read, so an empty list doesn't mean that there is none. */
  homebrewFailed: boolean;
  monsters: Monster[];
  unreadableMonsters: Unreadable[];
  goneMonsters: string[];
  /** As for homebrew. */
  monstersFailed: boolean;
}

interface Schema extends DBSchema {
  characters: { key: string; value: Character };
  homebrew: { key: string; value: Homebrew };
  /**
   * Single values, by name. `loadedSince` is when each id was last loaded from a file, and
   * `deletedClass:` with an id is what that class was called. `hintsOff` is true when he has turned
   * off the hints on the homebrew forms. `monster:` with its id is a monster, and `picture:` with the id
   * of a character or monster is its picture. They are kept here because another store would need a new
   * version of the database, which an older app can't open.
   */
  meta: {
    key: 'lastFullBackup' | 'loadedSince' | 'hintsOff' | `deletedClass:${string}` | PictureKey | MonsterKey | typeof THROWAWAY;
    value: string | boolean | Map<string, string> | Picture | Monster;
  };
}

type PictureKey = `picture:${string}`;
const pictureKey = (id: string): PictureKey => `picture:${id}`;
type MonsterKey = `monster:${string}`;
const monsterKey = (id: string): MonsterKey => `monster:${id}`;
const THROWAWAY = 'throwaway';

type StoreName = StoreNames<Schema>;
type Writing = IDBPTransaction<Schema, StoreName[], 'readwrite'>;

/** Every id this window knows to have been stored, so that a missing one can only have been deleted. */
const seen = { characters: new Set<string>(), homebrew: new Set<string>(), monsters: new Set<string>() };

let connection: Promise<IDBPDatabase<Schema>> | undefined;

/** The shared connection, opened on first use and again after it is lost. */
function open(): Promise<IDBPDatabase<Schema>> {
  if (connection) return connection;
  const opening: Promise<IDBPDatabase<Schema>> = openDB<Schema>('pathazar', 2, {
    // Only ever adds stores. What is in the others is not read or rewritten.
    upgrade(db, oldVersion) {
      // This window's own database, if it had one, was wiped, even if an old window has since made
      // another. What was in it is missing, not deleted.
      seen.characters.clear();
      seen.homebrew.clear();
      seen.monsters.clear();
      // Chromium often loses the first record ever put in a store if the page closes straight after.
      // So that this is never something of his, a throwaway goes first. It is deleted before the
      // upgrade commits, so nothing can load it.
      const throwaway = { id: 'throwaway' };
      const done: Promise<unknown>[] = [];
      if (oldVersion < 1) {
        const store = db.createObjectStore('characters', { keyPath: 'id' });
        done.push(store.put({ ...newCharacter(), ...throwaway }), store.delete(throwaway.id));
      }
      if (oldVersion < 2) {
        const store = db.createObjectStore('homebrew', { keyPath: 'id' });
        done.push(store.put({ ...newHomebrew('species'), ...throwaway }), store.delete(throwaway.id));
        db.createObjectStore('meta');
      }
      // If the upgrade fails, openDB reports it.
      Promise.all(done).catch(() => {});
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

async function begin<Mode extends 'readonly' | 'readwrite'>(stores: StoreName[], mode: Mode) {
  // Strict, so that a save reported as done survives a power cut.
  const options: IDBTransactionOptions = mode === 'readwrite' ? { durability: 'strict' } : {};
  const used = open();
  const db = await used;
  try {
    return db.transaction(stores, mode, options);
  } catch (error) {
    // The connection can die before its close event arrives. Reopen, once.
    if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') throw error;
    forget(used);
    return (await open()).transaction(stores, mode, options);
  }
}

/** Runs the steps in one transaction, resolving once it has committed. */
async function write(stores: StoreName[], steps: ((t: Writing) => Promise<unknown>)[]): Promise<void> {
  const transaction = await begin(stores, 'readwrite');
  const results: Promise<unknown>[] = [transaction.done];
  try {
    for (const step of steps) results.push(step(transaction));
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

type RecordStore = 'characters' | 'homebrew';

interface Rows {
  rows: unknown[];
  gone: string[];
}

/** Every row of these stores, as they all were at one moment. */
async function readRows(stores: RecordStore[]): Promise<Rows[]> {
  const transaction = await begin(stores, 'readonly');
  const known = stores.map((name) => [...seen[name]]);
  const [all] = await Promise.all([
    Promise.all(stores.map((name) => transaction.objectStore(name).getAll() as Promise<unknown[]>)),
    transaction.done,
  ]);
  return stores.map((name, i) => {
    const rows = all[i]!;
    const ids = new Set(rows.map(idOf));
    ids.forEach((id) => seen[name].add(id));
    return { rows, gone: known[i]!.filter((id) => !ids.has(id)) };
  });
}

/** Every stored row has an id, because it is the store's key. */
const idOf = (row: unknown): string => String((row as { id: unknown }).id);

type Parsed<T> = { ok: true; value: T } | { ok: false; reason: Unreadable['reason'] };

/** Newest first, with the rows that cannot be read. */
function sortOut<T extends { updatedAt: string }>(rows: unknown[], parse: (row: unknown) => Parsed<T>) {
  const readable: T[] = [];
  const unreadable: Unreadable[] = [];
  for (const row of rows) {
    const result = parse(row);
    if (result.ok) readable.push(result.value);
    else unreadable.push({ id: idOf(row), reason: result.reason });
  }
  readable.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return { readable, unreadable };
}

/** Newest first. Rows that cannot be read are reported and left as they are. */
export async function loadAll(): Promise<Loaded> {
  let stored: Rows[];
  try {
    stored = await readRows(['characters', 'homebrew']);
  } catch {
    // Damaged homebrew must not keep him from his characters.
    stored = await readRows(['characters']);
  }
  // Nor must monsters, which are read apart from both.
  const monsters = await readMonsters().catch(() => null);
  const [characterRows, homebrewRows] = stored;
  const characters = sortOut(characterRows!.rows, parseCharacter);
  const homebrew = sortOut(homebrewRows?.rows ?? [], parseHomebrew);
  return {
    characters: characters.readable,
    unreadable: characters.unreadable,
    gone: characterRows!.gone,
    homebrew: homebrew.readable,
    unreadableHomebrew: homebrew.unreadable,
    goneHomebrew: homebrewRows?.gone ?? [],
    homebrewFailed: !homebrewRows,
    monsters: monsters?.monsters ?? [],
    unreadableMonsters: monsters?.unreadable ?? [],
    goneMonsters: monsters?.gone ?? [],
    monstersFailed: !monsters,
  };
}

/** Newest first. Those that cannot be read are reported and left as they are. Rejects if there are some and none can be. */
export async function readMonsters(): Promise<{ monsters: Monster[]; unreadable: Unreadable[]; gone: string[] }> {
  const known = [...seen.monsters];
  const { entries, lost } = await readEntries('monster');
  const ids = new Set([...entries.map(([id]) => id), ...lost]);
  // `seen` is emptied when the database turns out to have been wiped, so that is not taken for deletions.
  const gone = known.filter((id) => !ids.has(id) && seen.monsters.has(id));
  ids.forEach((id) => seen.monsters.add(id));
  const rows = entries.map(([id, value]) => ({ id, value }));
  const { readable, unreadable } = sortOut(rows, (row): Parsed<Monster> => {
    const { id, value } = row as { id: string; value: unknown };
    const monster = parseMonster(value);
    if (typeof monster === 'string') return { ok: false, reason: monster };
    // Under another's key, saving it would make a second one.
    return monster.id === id ? { ok: true, value: monster } : { ok: false, reason: 'invalid' };
  });
  return {
    monsters: readable,
    unreadable: [...unreadable, ...lost.map((id): Unreadable => ({ id, reason: 'invalid' }))],
    gone,
  };
}

/** Puts it in the `meta` store. */
const metaStep = (key: PictureKey | MonsterKey, value: Picture | Monster) => (t: Writing): Promise<unknown> => {
  const store = t.objectStore('meta');
  // It may be the first record ever put in this store, which can be lost: see `open`.
  return Promise.all([store.put('', THROWAWAY), store.delete(THROWAWAY), store.put(value, key)]);
};

/** Puts it in the store, unless it would not be read back. */
function pictureStep(id: string, picture: Picture): (t: Writing) => Promise<unknown> {
  const parsed = parsePicture(picture);
  if (!parsed) throw new Error('A picture is damaged and cannot be saved.');
  return metaStep(pictureKey(id), parsed);
}

/** All of them are saved, or none. Pictures are by the id of their character or monster as it is saved. */
export async function saveAll(records: {
  characters: Character[]; homebrew: Homebrew[]; monsters?: Monster[]; pictures?: Map<string, Picture>;
}): Promise<void> {
  const { characters, homebrew, monsters = [], pictures = new Map<string, Picture>() } = records;
  // A record loadAll would refuse must never replace a good copy.
  if (!characters.every((c) => parseCharacter(c).ok)) {
    throw new Error('A character is damaged and cannot be saved.');
  }
  const stamped = homebrew.map((h): Homebrew => {
    const parsed = parseHomebrew(h);
    if (!parsed.ok) throw new Error('Some homebrew is damaged and cannot be saved.');
    // So that an older version of the app never takes a record for one that it knows all of.
    return { ...h, schemaVersion: parsed.value.schemaVersion };
  });
  if (monsters.some((m) => typeof parseMonster(m) === 'string')) {
    throw new Error('A monster is damaged and cannot be saved.');
  }
  const metaSteps = [
    ...monsters.map((m) => metaStep(monsterKey(m.id), m)),
    ...[...pictures].map(([id, picture]) => pictureStep(id, picture)),
  ];
  // Only the stores it needs, so that trouble with one never stops the others from saving.
  const stores: StoreName[] = [];
  if (characters.length > 0) stores.push('characters');
  if (homebrew.length > 0) stores.push('homebrew');
  if (metaSteps.length > 0) stores.push('meta');
  if (stores.length === 0) return;
  await write(stores, [
    ...characters.map((c) => (t: Writing) => t.objectStore('characters').put(c)),
    ...stamped.map((h) => (t: Writing) => t.objectStore('homebrew').put(h)),
    ...metaSteps,
  ]);
  characters.forEach((c) => seen.characters.add(c.id));
  homebrew.forEach((h) => seen.homebrew.add(h.id));
  monsters.forEach((m) => seen.monsters.add(m.id));
}

export const save = (c: Character): Promise<void> => saveMany([c]);

/** All of them are saved, or none. */
export const saveMany = (characters: Character[]): Promise<void> => saveAll({ characters, homebrew: [] });

export const saveHomebrew = (h: Homebrew): Promise<void> => saveAll({ characters: [], homebrew: [h] });

export const saveMonster = (m: Monster): Promise<void> => saveAll({ characters: [], homebrew: [], monsters: [m] });

/** Deletes the character and its picture, or the character alone if the picture stands in the way. */
export async function remove(id: string): Promise<void> {
  const character = (t: Writing) => t.objectStore('characters').delete(id);
  try {
    await write(['characters', 'meta'], [character, (t) => t.objectStore('meta').delete(pictureKey(id))]);
  } catch {
    await write(['characters'], [character]);
  }
  seen.characters.delete(id);
}

export async function removeHomebrew(id: string): Promise<void> {
  await write(['homebrew'], [(t) => t.objectStore('homebrew').delete(id)]);
  seen.homebrew.delete(id);
}

/** Deletes the monster and its picture, or the monster alone if the picture stands in the way. */
export async function removeMonster(id: string): Promise<void> {
  const monster = (t: Writing) => t.objectStore('meta').delete(monsterKey(id));
  try {
    await write(['meta'], [monster, (t) => t.objectStore('meta').delete(pictureKey(id))]);
  } catch {
    await write(['meta'], [monster]);
  }
  seen.monsters.delete(id);
}

/** `id` is that of a character or a monster. */
export const savePicture = (id: string, picture: Picture): Promise<void> =>
  saveAll({ characters: [], homebrew: [], pictures: new Map([[id, picture]]) });

export const removePicture = (id: string): Promise<void> =>
  write(['meta'], [(t) => t.objectStore('meta').delete(pictureKey(id))]);

/** What one reading of the store gives, in a transaction of its own. */
async function readFromMeta<T>(read: (store: IDBPObjectStore<Schema, StoreName[], 'meta', 'readonly'>) => Promise<T>): Promise<T> {
  const transaction = await begin(['meta'], 'readonly');
  const [value] = await Promise.all([read(transaction.objectStore('meta')), transaction.done]);
  return value;
}

type Entry = [id: string, value: unknown];

/**
 * All that is kept under keys that start with this and a colon, by the rest of the key. `lost` are those that
 * the browser can't give back. Rejects if there are some and none can be read.
 */
async function readEntries(prefix: 'picture' | 'monster'): Promise<{ entries: Entry[]; lost: string[] }> {
  // Every key that starts so, as ';' comes straight after ':'.
  const range = IDBKeyRange.bound(`${prefix}:`, `${prefix};`, false, true);
  const idOfKey = (key: string) => key.slice(prefix.length + 1);
  try {
    const entries = await readFromMeta(async (store) => {
      const [keys, values] = await Promise.all([store.getAllKeys(range), store.getAll(range)]);
      return keys.map((key, i): Entry => [idOfKey(key), values[i]]);
    });
    return { entries, lost: [] };
  } catch {
    // One that the browser can't give back fails all that are read with it, so each is read alone.
  }
  const keys = await readFromMeta((store) => store.getAllKeys(range));
  const read = await Promise.allSettled(keys.map((key) => readFromMeta((store) => store.get(key))));
  const failed = read.find((r) => r.status === 'rejected');
  if (failed && !read.some((r) => r.status === 'fulfilled')) throw failed.reason;
  const entries: Entry[] = [];
  const lost: string[] = [];
  read.forEach((result, i) => {
    const id = idOfKey(keys[i]!);
    if (result.status === 'fulfilled') entries.push([id, result.value]);
    else lost.push(id);
  });
  return { entries, lost };
}

/** Those that can be read, by the id of their character or monster. Rejects if there are some and none can be. */
export async function readPictures(): Promise<Map<string, Picture>> {
  const { entries } = await readEntries('picture');
  const pictures = new Map<string, Picture>();
  for (const [id, value] of entries) {
    const picture = parsePicture(value);
    if (picture) pictures.set(id, picture);
  }
  return pictures;
}

/** Remembers what a deleted class was called, for the subclasses that belonged to it. */
export const noteDeletedClass = (id: string, name: string): Promise<void> =>
  write(['meta'], [(t) => t.objectStore('meta').put(name, `deletedClass:${id}`)]);

/** null if it was not deleted on this device. */
export async function deletedClassName(id: string): Promise<string | null> {
  const transaction = await begin(['meta'], 'readonly');
  const [name] = await Promise.all([transaction.objectStore('meta').get(`deletedClass:${id}`), transaction.done]);
  return typeof name === 'string' ? name : null;
}

export const writeHintsOff = (off: boolean): Promise<void> =>
  write(['meta'], [(t) => t.objectStore('meta').put(off, 'hintsOff')]);

export async function readHintsOff(): Promise<boolean> {
  const transaction = await begin(['meta'], 'readonly');
  const [off] = await Promise.all([transaction.objectStore('meta').get('hintsOff'), transaction.done]);
  return off === true;
}

export interface Meta {
  /** null if there has been no full backup. */
  lastFullBackup: string | null;
  /** Ids loaded from a file that no full backup has taken in since. Some may no longer be stored. */
  loadedSince: string[];
}

const loadTimes = (value: unknown): Map<string, string> => new Map(value instanceof Map ? value : []);

export async function readMeta(): Promise<Meta> {
  const transaction = await begin(['meta'], 'readonly');
  const store = transaction.objectStore('meta');
  const [date, loaded] = await Promise.all([store.get('lastFullBackup'), store.get('loadedSince'), transaction.done]);
  return { lastFullBackup: isDate(date) ? date : null, loadedSince: [...loadTimes(loaded).keys()] };
}

/** Reads the list of what was loaded and writes it back in one transaction, so no other window can come between. */
async function changeLoaded(change: (loaded: Map<string, string>, t: Writing) => Promise<unknown>[]): Promise<void> {
  const transaction = await begin(['meta'], 'readwrite');
  const store = transaction.objectStore('meta');
  const loaded = loadTimes(await store.get('loadedSince'));
  const results = [...change(loaded, transaction), store.put(loaded, 'loadedSince'), transaction.done];
  // Without this, closing the page now would undo the write.
  transaction.commit();
  await Promise.all(results);
}

/** These have just been loaded from a file, so no earlier full backup has them as they are now. */
export async function noteLoaded(ids: string[]): Promise<void> {
  const now = new Date().toISOString();
  await changeLoaded((loaded) => {
    ids.forEach((id) => loaded.set(id, now));
    return [];
  });
}

/**
 * A full backup was made, of what was stored at `lastFullBackup`, with these ids in it. Any of them
 * loaded since then stays listed, as the file may not have that version.
 */
export async function writeMeta(backup: { lastFullBackup: string; inFile?: string[] }): Promise<void> {
  const { lastFullBackup, inFile = [] } = backup;
  await changeLoaded((loaded, t) => {
    for (const id of inFile) {
      const at = loaded.get(id);
      if (at !== undefined && at <= lastFullBackup) loaded.delete(id);
    }
    return [t.objectStore('meta').put(lastFullBackup, 'lastFullBackup')];
  });
}

/** Asks the browser not to clear the database to free space. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return false; // unsupported, or the browser failed
  }
}
