// Two windows on one device: what this one does when he comes back to it.
import 'fake-indexeddb/auto';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { deleteDB, openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import * as db from '../storage/db';
import { App } from './App';
import * as download from './download';
import { reset, unsaved } from './unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  for (const { id } of (await db.loadAll()).characters) await db.remove(id);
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
  async save(c: object) {
    const raw = await openDB('pathazar');
    await raw.put('characters', c);
    raw.close();
  },
  async remove(id: string) {
    const raw = await openDB('pathazar');
    await raw.delete('characters', id);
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
