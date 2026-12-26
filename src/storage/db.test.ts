import 'fake-indexeddb/auto';
import { forceCloseDatabase, IDBFactory } from 'fake-indexeddb';
import { deleteDB, openDB } from 'idb';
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

/** Passes the checks, which ignore extra fields, but the database cannot clone it. */
const uncloneable = (): Character => ({ ...newCharacter(), extra: () => {} }) as Character;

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
    expect(await db.loadAll()).toEqual({ characters: [], unreadable: [], gone: [] });
  });

  it('returns an equal character, leaving updatedAt alone', async () => {
    const c: Character = {
      ...named('Brunna', '2020-05-05T05:05:05.005Z'),
      choices: { 'barbarian:skills': ['athletics'] },
      trackersUsed: { 'barbarian:rage': 1 },
      currentHp: 4,
    };
    await db.save(c);
    expect(await db.loadAll()).toEqual({ characters: [c], unreadable: [], gone: [] });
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
    await db.loadAll(); // so that only the save meets the failure, not creating the database
    // As a full disk does: the write is accepted, then the commit is abandoned.
    // Script can't abort after a real commit(), so that is held back.
    vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementation(() => {});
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
});

describe('characters deleted by another window', () => {
  const removeRaw = async (id: string) => {
    const raw = await openDB('pathazar');
    await raw.delete('characters', id);
    raw.close();
  };

  it('reports ones it has saved or loaded, but not ones it deleted itself', async () => {
    const [saved, seen, mine] = [named('Saved'), named('Seen'), named('Mine')];
    await db.save(saved);
    await putRaw(seen);
    await db.loadAll();
    await db.save(mine);
    await db.remove(mine.id);
    await removeRaw(saved.id);
    await removeRaw(seen.id);
    expect((await db.loadAll()).gone.sort()).toEqual([saved.id, seen.id].sort());
    await putRaw(saved);
    expect((await db.loadAll()).gone).toEqual([seen.id]);
  });

  it('does not take a wiped database for deletions', async () => {
    await db.save(named('Thora'));
    await deleteDB('pathazar');
    expect(await db.loadAll()).toEqual({ characters: [], unreadable: [], gone: [] });
  });
});

describe('records that loadAll would refuse', () => {
  const bad: [string, Partial<Record<keyof Character, unknown>>][] = [
    ['a negative currentHp', { currentHp: -1 }],
    ['a NaN currentHp', { currentHp: NaN }],
    ['a fractional currentHp', { currentHp: 2.5 }],
    ['level 0', { level: 0 }],
    ['no id', { id: undefined }],
  ];

  it.each(bad)('are not saved over the good copy: %s', async (_, change) => {
    const good = named('Brunna');
    await db.save(good);
    await expect(db.save({ ...good, ...change } as Character)).rejects.toThrow('cannot be saved');
    expect(await storedRows()).toEqual([expect.objectContaining({ name: 'Brunna', level: 1, currentHp: null })]);
  });

  it('stop the whole of saveMany, leaving the good copy', async () => {
    const good = named('Brunna');
    await db.save(good);
    const changed = { ...good, name: 'changed' };
    await expect(db.saveMany([changed, { ...named('bad'), level: 0 }])).rejects.toThrow('cannot be saved');
    expect(await names()).toEqual(['Brunna']);
  });

  it('are refused by a rejected promise, not a throw', async () => {
    const result = db.save({ ...named('bad'), level: 0 });
    expect(result).toBeInstanceOf(Promise);
    await expect(result).rejects.toThrow();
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

  it('writes with strict durability, so a finished save survives a power cut', async () => {
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    const c = named('Brunna');
    await db.save(c);
    await db.remove(c.id);
    const writes = transaction.mock.calls.filter(([, mode]) => mode === 'readwrite');
    expect(writes.map(([, , options]) => options)).toEqual([{ durability: 'strict' }, { durability: 'strict' }]);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['save', () => db.save(named('after'))],
    ['loadAll', () => db.loadAll()],
  ])('reopens during %s if it died before saying so', async (_, use) => {
    const opened = vi.spyOn(indexedDB, 'open');
    await db.save(named('before'));
    // close() raises no close event, so the module still holds the dead connection.
    (opened.mock.results[0].value as IDBOpenDBRequest).result.close();
    await use();
    expect(opened).toHaveBeenCalledTimes(2);
  });

  it('retries a dead connection only once', async () => {
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
      throw new DOMException('closing', 'InvalidStateError');
    });
    await expect(db.save(named('Brunna'))).rejects.toMatchObject({ name: 'InvalidStateError' });
    expect(transaction).toHaveBeenCalledTimes(2);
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
