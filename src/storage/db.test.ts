import 'fake-indexeddb/auto';
import { forceCloseDatabase, IDBFactory } from 'fake-indexeddb';
import { deleteDB, openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { newHomebrew, type Homebrew } from '../homebrew/model';
import { newMonster, type Monster } from '../monsters/model';
import { clatterjaw, misterLid, soggyBottom } from '../test/monsters';
import { jpegOf, pictureOf } from '../test/pictures';

type Loaded = import('./db').Loaded;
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
async function putRaw(row: object, store = 'characters'): Promise<void> {
  await db.loadAll(); // creates the stores
  const raw = await openDB('pathazar');
  await raw.put(store, row);
  raw.close();
}

async function storedRows(store = 'characters'): Promise<unknown[]> {
  const raw = await openDB('pathazar');
  const rows = await raw.getAll(store);
  raw.close();
  return rows;
}

const NOTHING: Loaded = {
  characters: [], unreadable: [], gone: [],
  homebrew: [], unreadableHomebrew: [], goneHomebrew: [], homebrewFailed: false,
  monsters: [], unreadableMonsters: [], goneMonsters: [], monstersFailed: false,
};

const brew = (name: string, updatedAt = '2026-01-01T00:00:00.000Z'): Homebrew => {
  const h = newHomebrew('species');
  return { ...h, updatedAt, item: { ...h.item, name } } as Homebrew;
};

const names = async () => (await db.loadAll()).characters.map((c) => c.name);

describe('save and loadAll', () => {
  it('starts empty', async () => {
    expect(await db.loadAll()).toEqual(NOTHING);
  });

  it('returns an equal character, leaving updatedAt alone', async () => {
    const c: Character = {
      ...named('Brunna', '2020-05-05T05:05:05.005Z'),
      choices: { 'barbarian:skills': ['athletics'] },
      trackersUsed: { 'barbarian:rage': 1 },
      currentHp: 4,
    };
    await db.save(c);
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c] });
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
    expect(await db.loadAll()).toEqual(NOTHING);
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

  it('deletes the character even when its picture cannot be', async () => {
    const [gone, kept] = [named('gone'), named('kept')];
    await db.saveMany([gone, kept]);
    const real = IDBObjectStore.prototype.delete;
    vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(function (this: IDBObjectStore, key) {
      if (this.name === 'meta') throw new DOMException('broken', 'UnknownError');
      return real.call(this, key);
    });
    await db.remove(gone.id);
    const loaded = await db.loadAll();
    expect(loaded.characters.map((c) => c.name)).toEqual(['kept']);
    expect(loaded.gone).toEqual([]);
  });

  it('says so when the character itself cannot be deleted', async () => {
    const kept = named('kept');
    await db.save(kept);
    vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => {
      throw new DOMException('broken', 'UnknownError');
    });
    await expect(db.remove(kept.id)).rejects.toThrow('broken');
    expect(await names()).toEqual(['kept']);
  });
});

describe('the connection', () => {
  it('tries again after a failed open', async () => {
    // A database left by a later version refuses to open at version 2.
    (await openDB('pathazar', 3)).close();
    await expect(db.save(named('Brunna'))).rejects.toMatchObject({ name: 'VersionError' });

    await new Promise((resolve) => (indexedDB.deleteDatabase('pathazar').onsuccess = resolve));
    await db.save(named('Brunna'));
    expect(await names()).toEqual(['Brunna']);
  });

  it('makes way for a later version of the database', async () => {
    await db.save(named('Brunna'));
    const blocked = vi.fn();
    const later = await openDB('pathazar', 3, { blocked });
    expect(blocked).not.toHaveBeenCalled();
    later.close();
  });

  it('reopens on next use after making way', async () => {
    await db.save(named('Brunna'));
    const opened = vi.spyOn(indexedDB, 'open');
    // Deleting raises versionchange too, and leaves version 2 free to be opened again.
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

describe('a database from version 1', () => {
  /** Opens it as version 1 of the app did, which made way when a later version asked. */
  async function openV1(rows: object[] = []) {
    const old = await openDB('pathazar', 1, {
      upgrade: (raw) => void raw.createObjectStore('characters', { keyPath: 'id' }),
      blocking: () => old.close(),
    });
    for (const row of rows) await old.put('characters', row);
    return old;
  }
  const thora: Character = {
    ...named('Thora', '2026-02-02T00:00:00.000Z'), speciesId: 'dwarf', classId: 'barbarian',
    choices: { 'barbarian:skills': ['nature', 'survival'] }, trackersUsed: { 'barbarian:rage': 1 }, currentHp: 9,
  };
  const rows = [
    { ...thora, id: 'a' },
    { ...named('Dain'), id: 'b' },
    { id: 'c', schemaVersion: 9, name: ['from', 'the future'], extra: { deep: [1, null] } },
  ];

  it('opens with every row exactly as it was, readable or not', async () => {
    (await openV1(rows)).close();
    const before = JSON.stringify(rows);
    const loaded = await db.loadAll();
    expect(loaded).toEqual({
      ...NOTHING, characters: rows.slice(0, 2), unreadable: [{ id: 'c', reason: 'newer' }],
    });
    expect(JSON.stringify(await storedRows())).toBe(before);
    expect(await storedRows('homebrew')).toEqual([]);
    expect(await storedRows('meta')).toEqual([]);
    const raw = await openDB('pathazar');
    expect([raw.version, [...raw.objectStoreNames]]).toEqual([2, ['characters', 'homebrew', 'meta']]);
    raw.close();
  });

  it('is upgraded while a version 1 window is open, whose last save is kept', async () => {
    const old = await openV1(rows);
    const lastSave = old.put('characters', { ...rows[1], name: 'Dain Ironfoot' });
    const loaded = await db.loadAll();
    await lastSave;
    expect(loaded.characters.map((c) => c.name)).toEqual(['Thora', 'Dain Ironfoot']);
    expect(() => old.transaction('characters')).toThrow();
  });

  it('is not taken for deletions if an old window made it after a wipe', async () => {
    await db.saveAll({ characters: [named('Thora')], homebrew: [brew('Turnipfolk')] });
    await deleteDB('pathazar');
    (await openV1()).close();
    expect(await db.loadAll()).toEqual(NOTHING);
  });
});

describe('homebrew', () => {
  it('comes back equal, newest first, beside the characters', async () => {
    const [c, old, recent] = [named('Thora'), brew('Turnipfolk'), brew('Bogfolk', '2026-02-01T00:00:00.000Z')];
    await db.save(c);
    await db.saveHomebrew(old);
    await db.saveHomebrew(recent);
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c], homebrew: [recent, old] });
  });

  it('is deleted without touching anything else', async () => {
    const [mine, other] = [brew('Turnipfolk'), brew('Bogfolk')];
    // An imported character may have any id at all.
    const c = { ...named('Thora'), id: mine.id };
    await db.saveAll({ characters: [c], homebrew: [mine, other] });
    await db.removeHomebrew(mine.id);
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c], homebrew: [other] });
  });

  it('that cannot be read is reported and left as it was', async () => {
    const newer = { id: 'hb-a', schemaVersion: 1, kind: 'spell', item: { deep: [1] } };
    const broken = { id: 'dwarf', schemaVersion: 1, kind: 'species' };
    await db.saveHomebrew(brew('Turnipfolk'));
    await putRaw(newer, 'homebrew');
    await putRaw(broken, 'homebrew');
    const loaded = await db.loadAll();
    expect(loaded.homebrew.map((h) => h.item.name)).toEqual(['Turnipfolk']);
    expect(loaded.unreadableHomebrew).toEqual([
      { id: 'dwarf', reason: 'invalid' },
      { id: 'hb-a', reason: 'newer' },
    ]);
    expect(await storedRows('homebrew')).toEqual(expect.arrayContaining([newer, broken]));
  });

  it('that loadAll would refuse is not saved over the good copy', async () => {
    const good = brew('Turnipfolk');
    await db.saveHomebrew(good);
    const bad = { ...good, item: { ...good.item, speed: 0.5 } } as Homebrew;
    await expect(db.saveHomebrew(bad)).rejects.toThrow('cannot be saved');
    expect(await storedRows('homebrew')).toEqual([good]);
  });

  it('deleted by another window is reported, but not when deleted here', async () => {
    const [theirs, mine] = [brew('Turnipfolk'), brew('Bogfolk')];
    await db.saveAll({ characters: [], homebrew: [theirs, mine] });
    await db.removeHomebrew(mine.id);
    const raw = await openDB('pathazar');
    await raw.delete('homebrew', theirs.id);
    raw.close();
    expect(await db.loadAll()).toEqual({ ...NOTHING, goneHomebrew: [theirs.id] });
  });

  it('that will not load does not stop the characters loading or saving', async () => {
    const c = named('Thora');
    await db.saveAll({ characters: [c], homebrew: [brew('Turnipfolk')] });
    const getAll = IDBObjectStore.prototype.getAll;
    const broken = vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(function (this: IDBObjectStore) {
      if (this.name === 'homebrew') throw new DOMException('damaged', 'DataError');
      return getAll.call(this);
    });
    // Nothing is taken for a deletion.
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c], homebrewFailed: true });
    await db.save({ ...c, name: 'Thorin' });
    expect(await names()).toEqual(['Thorin']);
    broken.mockRestore();
    expect((await db.loadAll()).homebrew).toHaveLength(1);
  });
});

describe('saveAll', () => {
  it('marks homebrew with the version it needs, whatever it says itself', async () => {
    const old = brew('Turnipfolk');
    const grown = { ...old, id: 'hb-lit', item: { ...old.item, id: 'hb-lit', features: [{ id: 'f', name: 'Lit', level: 1, text: '', effects: [{ kind: 'halfProficiency' as const }] }] } } as typeof old;
    await db.saveAll({ characters: [], homebrew: [{ ...old, schemaVersion: 2 }, { ...grown, schemaVersion: 1 }] });
    const { homebrew } = await db.loadAll();
    expect(homebrew.find((h) => h.id === old.id)!.schemaVersion).toBe(1);
    expect(homebrew.find((h) => h.id === 'hb-lit')!.schemaVersion).toBe(2);
    // As it is in storage, not only as it is read.
    expect(await storedRows('homebrew')).toContainEqual(expect.objectContaining({ id: 'hb-lit', schemaVersion: 2 }));
  });

  const bad: [string, () => { characters: Character[]; homebrew: Homebrew[] }][] = [
    ['a damaged character', () => ({ characters: [named('a'), { ...named('b'), level: 0 }], homebrew: [brew('c')] })],
    ['damaged homebrew', () => ({ characters: [named('a')], homebrew: [brew('b'), { ...brew('c'), id: 'dwarf' } as Homebrew] })],
    ['a character that cannot be stored', () => ({ characters: [named('a'), uncloneable()], homebrew: [brew('b')] })],
    ['homebrew that cannot be stored', () => ({
      characters: [named('a')], homebrew: [brew('b'), { ...brew('c'), ...{ extra: () => {} } }],
    })],
  ];
  it.each(bad)('stores nothing if it is given %s', async (_, records) => {
    await expect(db.saveAll(records())).rejects.toThrow();
    expect(await db.loadAll()).toEqual(NOTHING);
  });

  it('stores both kinds in one strict transaction', async () => {
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    const [c, h] = [named('Thora'), brew('Turnipfolk')];
    await db.saveAll({ characters: [c], homebrew: [h] });
    expect(transaction.mock.calls).toEqual([[['characters', 'homebrew'], 'readwrite', { durability: 'strict' }]]);
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c], homebrew: [h] });
  });

  it('does nothing with nothing', async () => {
    await db.saveAll({ characters: [], homebrew: [] });
    expect(await db.loadAll()).toEqual(NOTHING);
  });
});

describe('the last full backup', () => {
  it('is null until it is written, and is remembered', async () => {
    expect(await db.readMeta()).toEqual({ lastFullBackup: null, loadedSince: [] });
    await db.writeMeta({ lastFullBackup: '2026-01-01T00:00:00.000Z' });
    await db.writeMeta({ lastFullBackup: '2026-02-02T00:00:00.000Z' });
    expect(await db.readMeta()).toEqual({ lastFullBackup: '2026-02-02T00:00:00.000Z', loadedSince: [] });
  });

  it('lists what was loaded until a full backup with it in the file', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2026-01-01T00:00:00.000Z');
    await Promise.all([db.noteLoaded(['a', 'b']), db.noteLoaded(['c'])]);
    vi.setSystemTime('2026-01-03T00:00:00.000Z');
    await db.noteLoaded(['b']);
    expect((await db.readMeta()).loadedSince.sort()).toEqual(['a', 'b', 'c']);
    await db.writeMeta({ lastFullBackup: '2026-01-02T00:00:00.000Z', inFile: ['a', 'b'] });
    expect((await db.readMeta()).loadedSince.sort()).toEqual(['b', 'c']);
    vi.useRealTimers();
  });

  it('commits what was loaded at once, so closing the page straight after cannot lose it', async () => {
    const put = vi.spyOn(IDBObjectStore.prototype, 'put');
    const commit = vi.spyOn(IDBTransaction.prototype, 'commit');
    await db.noteLoaded(['a']);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.invocationCallOrder[0]).toBeGreaterThan(put.mock.invocationCallOrder.at(-1)!);
    await db.writeMeta({ lastFullBackup: '2026-01-01T00:00:00.000Z' });
    expect(commit).toHaveBeenCalledTimes(2);
    expect(commit.mock.invocationCallOrder[1]).toBeGreaterThan(put.mock.invocationCallOrder.at(-1)!);
    expect(await db.readMeta()).toEqual({ lastFullBackup: '2026-01-01T00:00:00.000Z', loadedSince: ['a'] });
  });

  it('is null if what is stored is not a date', async () => {
    await db.writeMeta({ lastFullBackup: 'yesterday' });
    expect(await db.readMeta()).toEqual({ lastFullBackup: null, loadedSince: [] });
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

it('remembers what a deleted class was called', async () => {
  expect(await db.deletedClassName('hb-toll')).toBeNull();
  await db.noteDeletedClass('hb-toll', 'Toll Keeper');
  expect(await db.deletedClassName('hb-toll')).toBe('Toll Keeper');
  expect(await db.deletedClassName('hb-other')).toBeNull();
  // The rest of what is kept beside the records is as it was.
  expect(await db.readMeta()).toEqual({ lastFullBackup: null, loadedSince: [] });
});

describe('pictures', () => {
  const [one, two] = [pictureOf(1), pictureOf(2, '2026-02-02T00:00:00.000Z')];
  const pictures = async () => [...(await db.readPictures())];
  async function putMeta(value: unknown, key: string) {
    await db.loadAll();
    const raw = await openDB('pathazar');
    await raw.put('meta', value, key);
    raw.close();
  }

  it('are saved, replaced and removed, one by one', async () => {
    expect(await pictures()).toEqual([]);
    await db.savePicture('a', one);
    await db.savePicture('b', one);
    await db.savePicture('a', two);
    expect(await pictures()).toEqual([['a', two], ['b', one]]);
    await db.removePicture('a');
    expect(await pictures()).toEqual([['b', one]]);
  });

  it('leave the version of the database, its characters and everything else in it alone', async () => {
    const c = named('Thora');
    await db.save(c);
    await db.noteDeletedClass('hb-toll', 'Toll Keeper');
    await db.writeHintsOff(true);
    await db.writeMeta({ lastFullBackup: '2026-01-01T00:00:00.000Z' });
    const before = await storedRows('meta');
    await db.savePicture(c.id, one);
    expect(await pictures()).toEqual([[c.id, one]]);
    const raw = await openDB('pathazar');
    expect([raw.version, [...raw.objectStoreNames]]).toEqual([2, ['characters', 'homebrew', 'meta']]);
    raw.close();
    expect(await storedRows()).toEqual([c]);
    expect(await storedRows('meta')).toEqual(expect.arrayContaining(before));
    expect(await storedRows('meta')).toHaveLength(before.length + 1);
  });

  it('that are damaged are passed over, and hide none of the others', async () => {
    await putMeta('<html>', 'picture:a');
    await putMeta({ ...one, jpeg: jpegOf(1, 201_000) }, 'picture:c');
    await db.savePicture('b', one);
    expect(await pictures()).toEqual([['b', one]]);
  });

  /** The browser can't give back these values, as when a file of its own is lost. */
  function breakRows(...ids: string[]) {
    vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(() => {
      throw new DOMException('damaged', 'DataError');
    });
    const get = IDBObjectStore.prototype.get;
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (this: IDBObjectStore, key) {
      if (ids.includes(String(key))) throw new DOMException('damaged', 'DataError');
      return get.call(this, key);
    });
  }

  it('that the browser cannot read hide none of the others', async () => {
    await db.savePicture('a', one);
    await db.savePicture('b', two);
    breakRows('picture:a');
    expect(await pictures()).toEqual([['b', two]]);
  });

  it('reject if none can be read, so that nobody takes it for having none', async () => {
    await db.savePicture('a', one);
    breakRows('picture:a');
    await expect(db.readPictures()).rejects.toThrow();
  });

  it('that would not be read back are not saved over a good one', async () => {
    await db.savePicture('a', one);
    await expect(db.savePicture('a', { ...one, jpeg: jpegOf(1, 201_000) })).rejects.toThrow('cannot be saved');
    expect(await pictures()).toEqual([['a', one]]);
  });

  it('go with their character when it is deleted, in one transaction', async () => {
    const [c, other] = [named('Thora'), named('Wick')];
    await db.saveAll({ characters: [c, other], homebrew: [], pictures: new Map([[c.id, one], [other.id, two]]) });
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    await db.remove(c.id);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(await names()).toEqual(['Wick']);
    expect(await pictures()).toEqual([[other.id, two]]);
  });

  it('stay when homebrew of the same id is deleted', async () => {
    const h = brew('Turnipfolk');
    await db.saveHomebrew(h);
    await db.savePicture(h.id, one);
    await db.removeHomebrew(h.id);
    expect(await pictures()).toEqual([[h.id, one]]);
  });

  it('are saved with characters and homebrew, all or none', async () => {
    const records = { characters: [named('Thora')], homebrew: [brew('Turnipfolk')] };
    const bad = { ...one, jpeg: new Uint8Array(3) };
    await expect(db.saveAll({ ...records, pictures: new Map([['a', one], ['b', bad]]) })).rejects.toThrow('cannot be saved');
    expect([await db.loadAll(), await pictures()]).toEqual([NOTHING, []]);
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    await db.saveAll({ ...records, pictures: new Map([['a', one]]) });
    expect(transaction.mock.calls).toEqual([[['characters', 'homebrew', 'meta'], 'readwrite', { durability: 'strict' }]]);
    expect(await db.loadAll()).toEqual({ ...NOTHING, ...records });
    expect(await pictures()).toEqual([['a', one]]);
  });

  it('can be saved alone', async () => {
    await db.saveAll({ characters: [], homebrew: [], pictures: new Map([['a', one]]) });
    expect(await pictures()).toEqual([['a', one]]);
  });
});

describe('monsters', () => {
  const [puddle, crocodile] = [soggyBottom(), clatterjaw({ updatedAt: '2026-02-01T00:00:00.000Z' })];
  const read = async () => (await db.loadAll()).monsters;
  const raw = async <T>(use: (raw: Awaited<ReturnType<typeof openDB>>) => Promise<T>): Promise<T> => {
    await db.loadAll();
    const opened = await openDB('pathazar');
    const result = await use(opened);
    opened.close();
    return result;
  };
  const putMeta = (value: unknown, key: string) => raw((r) => r.put('meta', value, key));
  const getMeta = (key: string) => raw((r) => r.get('meta', key));

  it('come back equal, newest first, beside everything else', async () => {
    const [c, h] = [named('Thora'), brew('Turnipfolk')];
    await db.saveAll({ characters: [c], homebrew: [h], monsters: [puddle, crocodile] });
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c], homebrew: [h], monsters: [crocodile, puddle] });
    expect(await db.readMonsters()).toEqual({ monsters: [crocodile, puddle], unreadable: [], gone: [] });
  });

  it('are changed in place, by id', async () => {
    await db.saveMonster(puddle);
    await db.saveMonster({ ...puddle, name: 'Soggier Bottom' });
    expect((await read()).map((m) => m.name)).toEqual(['Soggier Bottom']);
  });

  it('change nothing that the version before them stored, and nothing in the shape of the database', async () => {
    // Just as that version leaves a database with one of everything in it.
    const thora = { ...named('Thora'), extra: { kept: [1, null] } };
    const folk = brew('Turnipfolk');
    const meta: [string, unknown][] = [
      ['lastFullBackup', '2026-01-01T00:00:00.000Z'], ['loadedSince', new Map([['a', '2026-01-02T00:00:00.000Z']])],
      ['hintsOff', true], ['deletedClass:hb-toll', 'Toll Keeper'], [`picture:${thora.id}`, pictureOf(1)],
    ];
    const old = await openDB('pathazar', 2, {
      upgrade(r) {
        r.createObjectStore('characters', { keyPath: 'id' });
        r.createObjectStore('homebrew', { keyPath: 'id' });
        r.createObjectStore('meta');
      },
    });
    await old.put('characters', thora);
    await old.put('homebrew', folk);
    for (const [key, value] of meta) await old.put('meta', value, key);
    old.close();
    const everything = () => raw(async (r) => ({
      version: r.version,
      stores: [...r.objectStoreNames],
      rows: await Promise.all([r.getAll('characters'), r.getAll('homebrew'), r.getAllKeys('meta'), r.getAll('meta')]),
    }));
    const before = await everything();
    expect(before.rows[2]).toHaveLength(5);
    expect((await db.loadAll()).monsters).toEqual([]);
    expect(await everything()).toEqual(before);
    await db.saveMonster(puddle);
    await db.removeMonster(puddle.id);
    expect(await everything()).toEqual(before);
    expect([...(await db.readPictures()).keys()]).toEqual([thora.id]);
  });

  it('that cannot be read are reported and left as they were', async () => {
    const newer = { ...puddle, id: 'mon-new', schemaVersion: 2, extra: true };
    const broken = { ...puddle, id: 'mon-broken', danger: 99 };
    await db.saveMonster(crocodile);
    await putMeta(newer, 'monster:mon-new');
    await putMeta(broken, 'monster:mon-broken');
    await putMeta('<html>', 'monster:mon-html');
    await putMeta(puddle, 'monster:mon-other');
    const loaded = await db.loadAll();
    expect(loaded.monsters).toEqual([crocodile]);
    expect(loaded.unreadableMonsters).toEqual([
      { id: 'mon-broken', reason: 'invalid' }, { id: 'mon-html', reason: 'invalid' },
      { id: 'mon-new', reason: 'newer' }, { id: 'mon-other', reason: 'invalid' },
    ]);
    expect(await getMeta('monster:mon-new')).toEqual(newer);
    expect(await getMeta('monster:mon-broken')).toEqual(broken);
  });

  it('that would not be read back are not saved over a good one, nor with anything else', async () => {
    await db.saveMonster(puddle);
    const bad = { ...puddle, own: { armorClass: 1_000_000 } } as Monster;
    await expect(db.saveMonster(bad)).rejects.toThrow('cannot be saved');
    await expect(db.saveAll({ characters: [named('Thora')], homebrew: [], monsters: [bad] })).rejects.toThrow('cannot be saved');
    expect(await db.loadAll()).toEqual({ ...NOTHING, monsters: [puddle] });
  });

  it('are saved with the rest all or none, as when storage is full', async () => {
    await db.saveMonster(puddle);
    vi.spyOn(IDBTransaction.prototype, 'commit').mockImplementation(() => {});
    const put = IDBObjectStore.prototype.put;
    const full = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, ...args) {
      const request = put.apply(this, args);
      if (args[1] === `monster:${crocodile.id}`) request.addEventListener('success', () => this.transaction.abort());
      return request;
    });
    const records = {
      characters: [named('Thora')], homebrew: [brew('Turnipfolk')], monsters: [crocodile], pictures: new Map([[puddle.id, pictureOf(1)]]),
    };
    await expect(db.saveAll(records)).rejects.toThrow();
    full.mockRestore();
    expect(await db.loadAll()).toEqual({ ...NOTHING, monsters: [puddle] });
    expect((await db.readPictures()).size).toBe(0);
  });

  it('go with their picture in one transaction, and leave every other', async () => {
    const lid = misterLid();
    await db.saveAll({
      characters: [], homebrew: [], monsters: [lid, crocodile],
      pictures: new Map([[lid.id, pictureOf(1)], [crocodile.id, pictureOf(2)]]),
    });
    const transaction = vi.spyOn(IDBDatabase.prototype, 'transaction');
    await db.removeMonster(lid.id);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(await db.loadAll()).toEqual({ ...NOTHING, monsters: [crocodile] });
    expect([...(await db.readPictures()).keys()]).toEqual([crocodile.id]);
  });

  /** Deleting anything whose key starts so fails. */
  function breakDeleting(prefix: string) {
    const real = IDBObjectStore.prototype.delete;
    return vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(function (this: IDBObjectStore, key) {
      if (String(key).startsWith(prefix)) throw new DOMException('broken', 'UnknownError');
      return real.call(this, key);
    });
  }

  it('are deleted even when their picture cannot be', async () => {
    await db.saveAll({ characters: [], homebrew: [], monsters: [puddle, crocodile], pictures: new Map([[puddle.id, pictureOf(1)]]) });
    breakDeleting('picture:');
    await db.removeMonster(puddle.id);
    expect(await db.loadAll()).toEqual({ ...NOTHING, monsters: [crocodile] });
  });

  it('keep their picture when they cannot be deleted themselves', async () => {
    await db.saveAll({ characters: [], homebrew: [], monsters: [puddle], pictures: new Map([[puddle.id, pictureOf(1)]]) });
    breakDeleting('monster:');
    await expect(db.removeMonster(puddle.id)).rejects.toThrow('broken');
    expect(await read()).toEqual([puddle]);
    expect((await db.readPictures()).size).toBe(1);
  });

  it('deleted by another window are reported, but not when deleted here or wiped', async () => {
    await db.saveAll({ characters: [], homebrew: [], monsters: [puddle, crocodile] });
    await db.removeMonster(crocodile.id);
    await raw((r) => r.delete('meta', `monster:${puddle.id}`));
    expect(await db.loadAll()).toEqual({ ...NOTHING, goneMonsters: [puddle.id] });
    await db.saveMonster(puddle);
    await deleteDB('pathazar');
    expect(await db.readMonsters()).toEqual({ monsters: [], unreadable: [], gone: [] });
  });

  it('that the browser cannot give back hide none of the others, and are not taken for deleted', async () => {
    await db.saveAll({ characters: [], homebrew: [], monsters: [puddle, crocodile] });
    vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(() => {
      throw new DOMException('damaged', 'DataError');
    });
    const get = IDBObjectStore.prototype.get;
    vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (this: IDBObjectStore, key) {
      if (key === `monster:${puddle.id}`) throw new DOMException('damaged', 'DataError');
      return get.call(this, key);
    });
    expect(await db.readMonsters()).toEqual({
      monsters: [crocodile], unreadable: [{ id: puddle.id, reason: 'invalid' }], gone: [],
    });
  });

  it('that will not load do not stop the rest from loading or saving', async () => {
    const c = named('Thora');
    await db.saveAll({ characters: [c], homebrew: [], monsters: [puddle] });
    const getAll = IDBObjectStore.prototype.getAll;
    const breaks = <T extends 'get' | 'getAllKeys'>(method: T) =>
      vi.spyOn(IDBObjectStore.prototype, method as 'get').mockImplementation(() => {
        throw new DOMException('damaged', 'DataError');
      });
    const all = vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(function (this: IDBObjectStore) {
      if (this.name === 'meta') throw new DOMException('damaged', 'DataError');
      return getAll.call(this);
    });
    const [keys, one] = [breaks('getAllKeys'), breaks('get')];
    // Nothing is taken for a deletion.
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [c], monstersFailed: true });
    await db.save({ ...c, name: 'Thorin' });
    [all, keys, one].forEach((spy) => spy.mockRestore());
    expect(await db.loadAll()).toEqual({ ...NOTHING, characters: [{ ...c, name: 'Thorin' }], monsters: [puddle] });
  });

  it('a new one can be saved as it is', async () => {
    const m = newMonster();
    await db.saveMonster(m);
    expect(await read()).toEqual([m]);
  });
});
