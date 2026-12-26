import 'fake-indexeddb/auto';
import { forceCloseDatabase, IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';

let db: typeof import('./db');

// A new factory and a new copy of the module, so no data or open connection is shared.
beforeEach(async () => {
  globalThis.indexedDB = new IDBFactory();
  vi.resetModules();
  db = await import('./db');
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const named = (name: string, updatedAt = '2026-01-01T00:00:00.000Z'): Character => ({
  ...newCharacter(),
  name,
  updatedAt,
});

/** A record the database cannot clone, so it cannot be stored. */
const uncloneable = (): Character => ({ ...newCharacter(), name: (() => {}) as unknown as string });

/** Writes a row as another build of the app might have, bypassing the checks. */
async function putRaw(row: object): Promise<void> {
  await db.loadAll(); // creates the store
  const raw = await openDB('pathazar');
  await raw.put('characters', row);
  raw.close();
}

async function storedRows(): Promise<unknown[]> {
  const raw = await openDB('pathazar');
  const rows = await raw.getAll('characters');
  raw.close();
  return rows;
}

const names = async () => (await db.loadAll()).characters.map((c) => c.name);

describe('save and loadAll', () => {
  it('starts empty', async () => {
    expect(await db.loadAll()).toEqual({ characters: [], unreadable: [] });
  });

  it('returns an equal character, leaving updatedAt alone', async () => {
    const c: Character = {
      ...named('Brunna', '2020-05-05T05:05:05.005Z'),
      choices: { 'barbarian:skills': ['athletics'] },
      trackersUsed: { 'barbarian:rage': 1 },
      currentHp: 4,
    };
    await db.save(c);
    expect(await db.loadAll()).toEqual({ characters: [c], unreadable: [] });
  });

  it('replaces the stored copy when saved again', async () => {
    const c = named('Brunna');
    await db.save(c);
    await db.save({ ...c, name: 'Brunna the Bold' });
    expect(await names()).toEqual(['Brunna the Bold']);
  });

  it('lists the newest updatedAt first', async () => {
    await db.saveMany([
      named('middle', '2026-02-01T00:00:00.000Z'),
      named('newest', '2026-03-01T00:00:00.000Z'),
      named('oldest', '2026-01-01T00:00:00.000Z'),
    ]);
    expect(await names()).toEqual(['newest', 'middle', 'oldest']);
  });

  it('reports rows it cannot read, and leaves them as they were', async () => {
    const newer = { ...named('from the future'), id: 'a', schemaVersion: 2, extra: true };
    const broken = { id: 'b', schemaVersion: 1, name: 7 };
    await db.save(named('Brunna'));
    await putRaw(newer);
    await putRaw(broken);

    const loaded = await db.loadAll();
    expect(loaded.characters.map((c) => c.name)).toEqual(['Brunna']);
    expect(loaded.unreadable).toEqual([
      { id: 'a', reason: 'newer' },
      { id: 'b', reason: 'invalid' },
    ]);
    const rows = await storedRows();
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(expect.arrayContaining([newer, broken]));
  });

  it('rejects when a character cannot be stored', async () => {
    await expect(db.save(uncloneable())).rejects.toThrow();
    expect(await storedRows()).toEqual([]);
  });

  it('rejects when the transaction fails after the request has succeeded', async () => {
    // As a full disk does: the write is accepted, then the commit is abandoned.
    const put = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value) {
      const request = put.call(this, value);
      request.addEventListener('success', () => this.transaction.abort());
      return request;
    });
    await expect(db.save(named('Brunna'))).rejects.toThrow();
    expect(await storedRows()).toEqual([]);
  });
});

describe('saveMany', () => {
  it('stores nothing if any one record cannot be stored', async () => {
    await db.save(named('already here'));
    await expect(db.saveMany([named('first'), uncloneable(), named('last')])).rejects.toThrow();
    expect(await names()).toEqual(['already here']);
  });

  it('stores nothing if the database refuses one record', async () => {
    const noKey = { ...named('no key'), id: undefined as unknown as string };
    await expect(db.saveMany([named('first'), noKey])).rejects.toThrow();
    expect(await names()).toEqual([]);
  });
});

describe('remove', () => {
  it('deletes only that character', async () => {
    const gone = named('gone');
    await db.saveMany([gone, named('kept')]);
    await db.remove(gone.id);
    expect(await names()).toEqual(['kept']);
  });
});

describe('the connection', () => {
  it('tries again after a failed open', async () => {
    // A database left by a later version refuses to open at version 1.
    (await openDB('pathazar', 2)).close();
    await expect(db.save(named('Brunna'))).rejects.toMatchObject({ name: 'VersionError' });

    await new Promise((resolve) => (indexedDB.deleteDatabase('pathazar').onsuccess = resolve));
    await db.save(named('Brunna'));
    expect(await names()).toEqual(['Brunna']);
  });

  it('makes way for a later version of the database', async () => {
    await db.save(named('Brunna'));
    const blocked = vi.fn();
    const later = await openDB('pathazar', 2, { blocked });
    expect(blocked).not.toHaveBeenCalled();
    later.close();
  });

  it('reopens on next use after making way', async () => {
    await db.save(named('Brunna'));
    const opened = vi.spyOn(indexedDB, 'open');
    // Deleting raises versionchange too, and leaves version 1 free to be opened again.
    await new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('pathazar');
      request.onsuccess = resolve;
      request.onerror = reject;
      request.onblocked = reject;
    });
    await db.save(named('after'));
    expect(opened).toHaveBeenCalledTimes(1);
    expect(await names()).toEqual(['after']);
  });

  it('reopens after the browser terminates it', async () => {
    const opened = vi.spyOn(indexedDB, 'open');
    await db.save(named('before'));
    const request = opened.mock.results[0].value as IDBOpenDBRequest;
    // Closes it from the browser's side, raising the close event.
    forceCloseDatabase(request.result as unknown as Parameters<typeof forceCloseDatabase>[0]);
    await new Promise((resolve) => setTimeout(resolve));
    await db.save(named('after'));
    expect(opened).toHaveBeenCalledTimes(2);
    expect(await names()).toHaveLength(2);
  });
});

describe('requestPersistence', () => {
  const withStorage = (storage: unknown) => vi.stubGlobal('navigator', { storage });

  it('is false when storage is unsupported', async () => {
    withStorage(undefined);
    expect(await db.requestPersistence()).toBe(false);
  });

  it('is true without asking when storage is already persistent', async () => {
    const persist = vi.fn();
    withStorage({ persisted: async () => true, persist });
    expect(await db.requestPersistence()).toBe(true);
    expect(persist).not.toHaveBeenCalled();
  });

  it.each([true, false])('passes on the answer %s', async (answer) => {
    withStorage({ persisted: async () => false, persist: async () => answer });
    expect(await db.requestPersistence()).toBe(answer);
  });

  it('is false rather than throwing when the browser fails', async () => {
    withStorage({ persisted: async () => false, persist: () => Promise.reject(new Error('no')) });
    expect(await db.requestPersistence()).toBe(false);
  });
});
