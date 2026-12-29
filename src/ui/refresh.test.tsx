// Two windows on one device: what this one does when he comes back to it.
import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { deleteDB, openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { newHomebrew, type Homebrew } from '../homebrew/model';
import type { Species } from '../rules/types';
import * as db from '../storage/db';
import { App } from './App';
import * as download from './download';
import { heldHomebrew, homebrewKeeper } from './heldHomebrew';
import { loadLatest, reset, saveEverything, unsaved } from './unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  const { characters, homebrew } = await db.loadAll();
  for (const { id } of characters) await db.remove(id);
  for (const { id } of homebrew) await db.removeHomebrew(id);
});
afterEach(() => void vi.restoreAllMocks());

const thora: Character = {
  ...newCharacter(),
  name: 'Thora',
  classId: 'barbarian',
  baseScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const levelled: Character = { ...thora, level: 5, updatedAt: '2026-01-02T00:00:00.000Z' };

/** Another window has its own copy of the app, so it goes straight to the database. */
const elsewhere = {
  async save(c: object, store = 'characters') {
    const raw = await openDB('pathazar');
    await raw.put(store, c);
    raw.close();
  },
  async remove(id: string, store = 'characters') {
    const raw = await openDB('pathazar');
    await raw.delete(store, id);
    raw.close();
  },
};
const stored = async (id = thora.id) => (await db.loadAll()).characters.find((c) => c.id === id);

const see = (state: 'visible' | 'hidden') => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
};
/** As when he returns from another window, which sends both events. */
const comeBack = () => {
  see('visible');
  window.dispatchEvent(new Event('focus'));
};
const pause = (ms = 50) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

const level = () => screen.getByLabelText<HTMLSelectElement>('Level').value;
const nameField = () => screen.getByLabelText<HTMLInputElement>('Name');
const type = (name: string) => fireEvent.input(nameField(), { target: { value: name } });
const GONE = "That character isn't here.";

async function openSheet() {
  await db.save(thora);
  location.hash = `#/c/${thora.id}`;
  render(<App />);
  await screen.findByLabelText('Name');
}

/** Holds the next read of the database until the returned function is called. */
function holdNextRead() {
  const real = db.loadAll;
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  vi.spyOn(db, 'loadAll').mockImplementationOnce(async () => {
    const loaded = await real();
    await held;
    return loaded;
  });
  return release;
}

test.each(['visibilitychange', 'focus'])('the sheet shows a newer stored version on %s, and builds on it', async (event) => {
  await openSheet();
  await elsewhere.save(levelled);
  if (event === 'focus') window.dispatchEvent(new Event('focus'));
  else see('visible');
  await waitFor(() => expect(level()).toBe('5'));
  await fireEvent.click(screen.getByLabelText('Use 1 spent'));
  await waitFor(async () => expect((await stored())!.trackersUsed).toEqual({ 'barbarian:rage': 1 }));
  expect((await stored())!.level).toBe(5);
});

test('an older version put back elsewhere from a backup is shown too', async () => {
  await openSheet();
  await elsewhere.save({ ...levelled, updatedAt: '2025-01-01T00:00:00.000Z' });
  comeBack();
  await waitFor(() => expect(level()).toBe('5'));
});

test('the very version this window opened with, put back elsewhere after a change here, is shown', async () => {
  await openSheet();
  // Twice, because each replacement must be shown, not only the first.
  for (const name of ['Thorin', 'Dain']) {
    await fireEvent.change(screen.getByLabelText('Level'), { target: { value: '5' } });
    await waitFor(async () => expect((await stored())!.level).toBe(5));
    await elsewhere.save(thora);
    comeBack();
    await waitFor(() => expect(level()).toBe('1'));
    await type(name);
    await waitFor(async () => expect(await stored()).toMatchObject({ name, level: 1 }));
  }
});

test('half-typed entries are forgotten when a newer version is shown, and kept when it is not', async () => {
  await openSheet();
  const hp = () => screen.getByLabelText<HTMLInputElement>('Current hit points');
  await fireEvent.input(hp(), { target: { value: '' } });
  comeBack();
  await pause();
  expect(hp().value).toBe('');
  await elsewhere.save({ ...levelled, currentHp: 20 });
  comeBack();
  await waitFor(() => expect(hp().value).toBe('20'));
  await fireEvent.blur(hp());
  await pause(400);
  expect((await stored())!.currentHp).toBe(20);
});

test('a change pending when the window is hidden is stored, then what came later elsewhere is shown', async () => {
  await openSheet();
  await type('Thorin');
  see('hidden');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
  await elsewhere.save({ ...(await stored())!, level: 5, updatedAt: '2099-01-02T00:00:00.000Z' });
  comeBack();
  await waitFor(() => expect(level()).toBe('5'));
  expect(nameField().value).toBe('Thorin');
});

test('a save still running on return finishes before the database is read again', async () => {
  await openSheet();
  let finish!: () => void;
  const real = db.save;
  vi.spyOn(db, 'save').mockImplementationOnce(async (c) => {
    await real(c);
    await new Promise<void>((resolve) => (finish = resolve));
  });
  await type('Thorin');
  see('hidden');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
  await elsewhere.save({ ...levelled, name: 'Dain', updatedAt: '2099-01-02T00:00:00.000Z' });
  comeBack();
  await pause();
  expect(nameField().value).toBe('Thorin');
  finish();
  await waitFor(() => expect(nameField().value).toBe('Dain'));
});

test('a change typed while the re-read is running is kept and saved', async () => {
  await openSheet();
  await elsewhere.save(levelled);
  const release = holdNextRead();
  see('visible');
  await type('Thorin');
  release();
  await pause();
  expect(nameField().value).toBe('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
});

test('a change typed and stored while the re-read is running is not replaced by what it read', async () => {
  await openSheet();
  await elsewhere.save(levelled);
  const release = holdNextRead();
  see('visible');
  await pause();
  await type('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
  release();
  await pause();
  expect(nameField().value).toBe('Thorin');
});

test('a change made just before the return is kept and saved', async () => {
  await openSheet();
  await elsewhere.save(levelled);
  await type('Thorin');
  comeBack();
  await pause();
  expect(nameField().value).toBe('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
});

test('when the whole database is wiped, the open sheet keeps the only copy', async () => {
  await openSheet();
  await deleteDB('pathazar');
  comeBack();
  await pause();
  await type('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
});

test('a change that could not be saved stays, whatever is stored', async () => {
  await openSheet();
  const save = vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await type('Thorin');
  await screen.findByRole('alert');
  await elsewhere.save(levelled);
  comeBack();
  await pause();
  expect(nameField().value).toBe('Thorin');
  expect(unsaved(thora.id)?.name).toBe('Thorin');
  expect(screen.getByRole('alert').textContent).toMatch(/^Not saved/);
  save.mockRestore();
});

test('a re-read that fails leaves the sheet as it is, still saving', async () => {
  await openSheet();
  vi.spyOn(db, 'loadAll').mockRejectedValueOnce(new Error('broken')).mockRejectedValueOnce(new Error('broken'));
  comeBack();
  await pause();
  expect(screen.queryByRole('alert')).toBeNull();
  await type('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
});

test('a character deleted elsewhere is not here, and is never saved back', async () => {
  await openSheet();
  await elsewhere.remove(thora.id);
  comeBack();
  expect(await screen.findByText(GONE)).toBeDefined();
  see('hidden');
  await pause(400);
  expect(await stored()).toBeUndefined();
});

test('a deletion elsewhere wins over a change typed while that is being found out', async () => {
  await openSheet();
  await elsewhere.remove(thora.id);
  const release = holdNextRead();
  see('visible');
  await type('Thorin');
  release();
  expect(await screen.findByText(GONE)).toBeDefined();
  await pause(400);
  expect(await stored()).toBeUndefined();
});

test.each(['sheet', 'roll'])('a deletion elsewhere wins over a change held after a failed save, on the %s', async (where) => {
  await openSheet();
  const save = vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await type('Thorin');
  await screen.findByRole('alert');
  if (where === 'roll') {
    location.hash = '#/';
    await screen.findByRole('listitem', { name: 'Thorin' });
  }
  save.mockRestore();
  await elsewhere.remove(thora.id);
  comeBack();
  if (where === 'sheet') await screen.findByText(GONE);
  else await waitFor(() => expect(screen.queryByRole('listitem')).toBeNull());
  expect(screen.queryByRole('alert')).toBeNull();
  expect(unsaved(thora.id)).toBeUndefined();
  await pause(400);
  expect(await stored()).toBeUndefined();
});

test('a new character that was never stored is not taken for a deleted one', async () => {
  const save = vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  render(<App />);
  await fireEvent.click(await screen.findByRole('button', { name: /^Sign the register/ }));
  await screen.findByLabelText('Name');
  await type('Dain');
  comeBack();
  await pause();
  expect(nameField().value).toBe('Dain');
  save.mockRestore();
  await type('Dain Ironfoot');
  await waitFor(async () => expect((await db.loadAll()).characters.map((c) => c.name)).toEqual(['Dain Ironfoot']));
});

test('a character deleted elsewhere and then brought back can be opened and saved', async () => {
  await openSheet();
  await elsewhere.remove(thora.id);
  comeBack();
  await screen.findByText(GONE);
  await elsewhere.save(levelled);
  location.hash = '#/';
  await fireEvent.click(await screen.findByRole('link', { name: 'Open' }));
  await screen.findByLabelText('Name');
  await type('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
});

test('a record another version of the app has changed is left alone', async () => {
  await openSheet();
  await elsewhere.save({ id: thora.id, schemaVersion: 2 });
  comeBack();
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your characters couldn't be opened. Nothing has been deleted.",
  );
  see('hidden');
  await pause(400);
  expect((await db.loadAll()).unreadable).toEqual([{ id: thora.id, reason: 'newer' }]);
});

const entry = (name: string) => within(screen.getByRole('listitem', { name }));

test('the roll is read again on return, and a failed re-read leaves it as it was', async () => {
  await db.save(thora);
  render(<App />);
  await screen.findByRole('listitem', { name: 'Thora' });
  await elsewhere.save(levelled);
  comeBack();
  await waitFor(() => expect(entry('Thora').getByText(/^Level 5/)).toBeDefined());
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  comeBack();
  await pause();
  expect(entry('Thora').getByText(/^Level 5/)).toBeDefined();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('posting a copy and duplicating use what is stored now', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await db.save(thora);
  render(<App />);
  await screen.findByRole('listitem', { name: 'Thora' });
  await elsewhere.save(levelled);
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Post a copy (backup)' }));
  await waitFor(() => expect(sent.mock.lastCall![1]).toContain('"level": 5'));

  await elsewhere.save({ ...levelled, level: 4, updatedAt: '2026-01-03T00:00:00.000Z' });
  await fireEvent.click(screen.getByRole('button', { name: 'Post a copy of everything (backup)' }));
  await waitFor(() => expect(sent.mock.lastCall![1]).toContain('"level": 4'));

  await elsewhere.save({ ...levelled, level: 3, updatedAt: '2026-01-04T00:00:00.000Z' });
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Duplicate' }));
  await screen.findByRole('listitem', { name: 'Thora (copy)' });
  expect(entry('Thora (copy)').getByText(/^Level 3/)).toBeDefined();
});

test.each(['Post a copy (backup)', 'Duplicate'])('%s says so when the character has gone', async (action) => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await db.save(thora);
  render(<App />);
  await screen.findByRole('listitem', { name: 'Thora' });
  await elsewhere.remove(thora.id);
  await fireEvent.click(entry('Thora').getByRole('button', { name: action }));
  expect((await screen.findByRole('alert')).textContent).toBe("Thora isn't here any more. Nothing was changed.");
  expect(screen.queryByRole('listitem')).toBeNull();
  expect(sent).not.toHaveBeenCalled();
});

test('a copy can still be posted when the database cannot be read', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await db.save(thora);
  render(<App />);
  await screen.findByRole('listitem', { name: 'Thora' });
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Post a copy (backup)' }));
  await waitFor(() => expect(sent.mock.lastCall![1]).toContain('"name": "Thora"'));
});

const blankSpecies = newHomebrew('species');
const turnipfolk = (change: Partial<Species>, day = 1): Homebrew => ({
  ...blankSpecies,
  kind: 'species',
  updatedAt: `2026-01-0${day}T00:00:00.000Z`,
  item: { ...(blankSpecies.item as Species), name: 'Turnipfolk', speed: 25, ...change },
});
const speed = () => screen.getByRole('group', { name: 'Speed' }).textContent;
const speciesShown = () => screen.getByLabelText<HTMLSelectElement>('Species').selectedOptions[0]!.textContent;
const NO_HOMEBREW = /^Your homebrew couldn't be opened\. Nothing has been deleted\./;

async function openTurnip() {
  await db.saveHomebrew(turnipfolk({}));
  await db.save({ ...thora, speciesId: blankSpecies.id });
  location.hash = `#/c/${thora.id}`;
  render(<App />);
  await screen.findByLabelText('Name');
}

test('homebrew counts on the sheet, on paper and on the roll', async () => {
  await openTurnip();
  expect(speciesShown()).toBe('Turnipfolk');
  expect(speed()).toContain('25');
  expect(document.querySelector('.print-who')!.textContent).toContain('Turnipfolk');
  location.hash = '#/';
  await screen.findByRole('listitem', { name: 'Thora' });
  expect(entry('Thora').getByText('Level 1, Turnipfolk, Barbarian')).toBeDefined();
});

test.each(['sheet', 'roll'])('homebrew changed elsewhere is shown on return to the %s', async (where) => {
  await openTurnip();
  if (where === 'roll') {
    location.hash = '#/';
    await screen.findByRole('listitem', { name: 'Thora' });
  }
  await elsewhere.save(turnipfolk({ name: 'Swedefolk', speed: 35 }, 2), 'homebrew');
  comeBack();
  if (where === 'roll') return void (await screen.findByText('Level 1, Swedefolk, Barbarian'));
  await waitFor(() => expect(speed()).toContain('35'));
  expect(speciesShown()).toBe('Swedefolk');
});

test('homebrew refreshed on return leaves a change typed on the sheet alone', async () => {
  await openTurnip();
  await elsewhere.save(turnipfolk({ speed: 35 }, 2), 'homebrew');
  await type('Thorin');
  comeBack();
  await waitFor(() => expect(speed()).toContain('35'));
  expect(nameField().value).toBe('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
});

test('homebrew deleted elsewhere becomes a hole, and the character keeps what it chose', async () => {
  await openTurnip();
  await elsewhere.remove(blankSpecies.id, 'homebrew');
  comeBack();
  await waitFor(() => expect(speciesShown()).toBe('Not in the register any more'));
  await type('Thorin');
  await waitFor(async () => expect((await stored())!.name).toBe('Thorin'));
  expect((await stored())!.speciesId).toBe(blankSpecies.id);
  await elsewhere.save(turnipfolk({}), 'homebrew');
  comeBack();
  await waitFor(() => expect(speciesShown()).toBe('Turnipfolk'));
});

test('a deletion elsewhere beats a homebrew change held here, which is never saved back', async () => {
  await openTurnip();
  const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
  await homebrewKeeper.keep(turnipfolk({ speed: 40 }, 2)).catch(() => {});
  // The failed change is still what the sheet uses, and is owned up to.
  await waitFor(() => expect(speed()).toContain('40'));
  expect((await screen.findByRole('alert')).textContent).toMatch(/^Not saved/);
  save.mockRestore();
  await elsewhere.remove(blankSpecies.id, 'homebrew');
  comeBack();
  await waitFor(() => expect(speciesShown()).toBe('Not in the register any more'));
  expect(screen.queryByRole('alert')).toBeNull();
  await homebrewKeeper.keep(turnipfolk({ speed: 45 }, 3));
  expect((await db.loadAll()).homebrew).toEqual([]);
});

test('a homebrew change held here is not replaced by a newer one elsewhere, and is saved with everything', async () => {
  await openTurnip();
  const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
  await homebrewKeeper.keep(turnipfolk({ speed: 40 }, 2)).catch(() => {});
  await elsewhere.save(turnipfolk({ speed: 35 }, 3), 'homebrew');
  comeBack();
  await pause();
  expect(speed()).toContain('40');
  await expect(saveEverything()).rejects.toThrow('disk full');
  save.mockRestore();
  await saveEverything();
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect((await db.loadAll()).homebrew[0]!.item).toMatchObject({ speed: 40 });
});

test('homebrew stored or deleted here while the database is being read is not undone by that read', async () => {
  await db.saveHomebrew(turnipfolk({}));
  let release = holdNextRead();
  let read = loadLatest();
  await homebrewKeeper.keep(turnipfolk({ speed: 40 }, 2));
  release();
  expect((await read).homebrew[0]!.item).toMatchObject({ speed: 40 });

  release = holdNextRead();
  read = loadLatest();
  await homebrewKeeper.strike(blankSpecies.id);
  release();
  expect((await read).homebrew).toEqual([]);
});

test('an older read that finishes last does not put old homebrew back', async () => {
  await db.saveHomebrew(turnipfolk({}));
  const release = holdNextRead();
  const slow = loadLatest();
  await pause();
  await elsewhere.save(turnipfolk({ speed: 35 }, 2), 'homebrew');
  await loadLatest();
  release();
  await slow;
  expect(heldHomebrew().items[0]!.item).toMatchObject({ speed: 35 });
});

test('when the whole database is wiped, the open sheet keeps its homebrew', async () => {
  await openTurnip();
  await deleteDB('pathazar');
  comeBack();
  await pause();
  expect(speciesShown()).toBe('Turnipfolk');
});

/** Makes only the homebrew impossible to read. */
function breakHomebrew() {
  const getAll = IDBObjectStore.prototype.getAll;
  return vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(function (this: IDBObjectStore) {
    if (this.name === 'homebrew') throw new DOMException('damaged', 'DataError');
    return getAll.call(this);
  });
}

test('if homebrew cannot be loaded, the characters still open, and it says so until it can be', async () => {
  const broken = breakHomebrew();
  await openTurnip();
  expect(screen.getByText(NO_HOMEBREW)).toBeDefined();
  expect(speciesShown()).toBe("Couldn't be opened");
  expect(level()).toBe('1');
  expect(within(screen.getByRole('region', { name: 'Features' })).getByText('Rage')).toBeDefined();
  location.hash = '#/';
  await screen.findByRole('listitem', { name: 'Thora' });
  expect(screen.getByText(NO_HOMEBREW)).toBeDefined();
  broken.mockRestore();
  comeBack();
  await screen.findByText('Level 1, Turnipfolk, Barbarian');
  expect(screen.queryByText(NO_HOMEBREW)).toBeNull();
});

test('homebrew that cannot be read again on return stays as it was', async () => {
  await openTurnip();
  breakHomebrew();
  comeBack();
  await pause();
  expect(speciesShown()).toBe('Turnipfolk');
  expect(screen.queryByText(NO_HOMEBREW)).toBeNull();
});

test('homebrew from a newer version is reported on the roll and left alone', async () => {
  const newer = { ...turnipfolk({}), schemaVersion: 4 };
  await elsewhere.save(newer, 'homebrew');
  await db.save({ ...thora, speciesId: blankSpecies.id });
  render(<App />);
  expect((await screen.findByText(/^1 homebrew item/)).textContent).toBe(
    "1 homebrew item couldn't be opened. It has not been deleted. Updating the app may help. Copies you post won't include it.",
  );
  // Not "Not in the register any more", which would sound as if it had been deleted.
  expect(screen.getByText("Level 1, Couldn't be opened, Barbarian")).toBeDefined();
  const raw = await openDB('pathazar');
  expect(await raw.getAll('homebrew')).toEqual([newer]);
  await raw.clear('homebrew');
  raw.close();
});

test('a deletion elsewhere, once seen, is not undone by a save while the database is read again', async () => {
  await openSheet();
  const save = vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await type('Thorin');
  await screen.findByRole('alert');
  save.mockRestore();
  await elsewhere.remove(thora.id);
  const real = db.loadAll;
  const release = holdNextRead();
  const read = loadLatest();
  await pause();
  // Makes the first read out of date, so there is a second. The held change is tried again before it.
  await homebrewKeeper.keep(newHomebrew('species'));
  vi.mocked(db.loadAll).mockImplementationOnce(async () => {
    await saveEverything();
    return real();
  });
  release();
  expect((await read).characters).toEqual([]);
  expect(await stored()).toBeUndefined();
});

test('when nothing at all can be loaded, only that is said', async () => {
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  render(<App />);
  await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByText(NO_HOMEBREW)).toBeNull();
});

test('the homebrew notice goes when the characters cannot be loaded either', async () => {
  const broken = breakHomebrew();
  await openTurnip();
  expect(screen.getByText(NO_HOMEBREW)).toBeDefined();
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  location.hash = '#/';
  await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByText(NO_HOMEBREW)).toBeNull();
  broken.mockRestore();
});
