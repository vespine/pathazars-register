import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeBackup, readBackup } from '../character/backup';
import { newCharacter, type Character } from '../character/model';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import * as db from '../storage/db';
import { App } from './App';
import * as download from './download';
import { keep, reset, strike, unsaved } from './unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  await db.loadAll(); // creates the store
  const raw = await openDB('pathazar');
  await raw.clear('characters');
  raw.close();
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

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const findButton = (name: string | RegExp) => screen.findByRole<HTMLButtonElement>('button', { name });
const entry = (name: string) => within(screen.getByRole('listitem', { name }));
const entryNames = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const dialog = () => within(screen.getByRole('dialog'));
const SIGN = 'Sign the register (new character)';

async function openRoll(...characters: Character[]) {
  if (characters.length) await db.saveMany(characters);
  const view = render(<App />);
  await findButton(SIGN);
  return view;
}

async function putRaw(row: object) {
  const raw = await openDB('pathazar');
  await raw.put('characters', row);
  raw.close();
}

const stored = async () => (await db.loadAll()).characters;
const storedNames = async () => (await stored()).map((c) => c.name).sort();

const fileInput = () => screen.getByLabelText<HTMLInputElement>('Backup file');
function load(text: string | (() => Promise<string>)) {
  const read = typeof text === 'string' ? () => Promise.resolve(text) : text;
  return fireEvent.change(fileInput(), { target: { files: [{ text: read }] } });
}
const backupOf = (...cs: Character[]) => makeBackup(cs, new Date(), 'all').text;

test('an empty roll offers to sign, and says where characters are kept', async () => {
  await openRoll();
  expect(
    screen.getByText(
      "Characters are kept only on this device. Clearing Chrome's data erases them, so post a copy (backup) regularly.",
    ),
  ).toBeDefined();
  expect(button('Post a copy of everything (backup)').disabled).toBe(true);
  expect(fileInput().hasAttribute('accept')).toBe(false);
  expect(entryNames()).toEqual([]);
});

test('signing the register saves a blank sheet and opens it', async () => {
  const persist = vi.spyOn(db, 'requestPersistence').mockResolvedValue(true);
  await openRoll();
  await fireEvent.click(button(SIGN));
  expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('');
  const [saved] = await stored();
  expect(location.hash).toBe(`#/c/${saved!.id}`);
  expect(persist).toHaveBeenCalledTimes(1);
});

test('persistence is asked for each time the roll opens with a character on it', async () => {
  const persist = vi.spyOn(db, 'requestPersistence').mockResolvedValue(false);
  const { unmount } = await openRoll();
  expect(persist).not.toHaveBeenCalled();
  unmount();
  for (const times of [1, 2]) {
    const view = await openRoll(named('Thora'));
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(times));
    view.unmount();
  }
});

test('a new character that cannot be saved still opens, with the warning', async () => {
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await openRoll();
  await fireEvent.click(button(SIGN));
  expect(await screen.findByLabelText('Name')).toBeDefined();
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Not saved. Keep the app open and post a copy (backup) now.',
  );
});

test('changes that could not be saved are not lost by going to the roll and back', async () => {
  await openRoll(named('Thora'));
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open' }));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thorin' } });
  await screen.findByRole('alert');
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the roll' }));
  await findButton(SIGN);
  expect(entryNames()).toEqual(['Thorin']);
  expect(screen.getByRole('alert').textContent).toMatch(/^Not saved/);
  await fireEvent.click(entry('Thorin').getByRole('link', { name: 'Open' }));
  expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('Thorin');
});

test('the warning goes once a new character has been saved after all', async () => {
  vi.spyOn(db, 'save').mockRejectedValueOnce(new Error('busy'));
  await openRoll();
  await fireEvent.click(button(SIGN));
  await screen.findByRole('alert');
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  expect(await stored()).toHaveLength(1);
});

test('a deleted character brought back from a backup saves its changes again', async () => {
  const thora = named('Thora');
  await openRoll(thora);
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Strike from the register (delete)' }));
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(entryNames()).toEqual([]));
  await load(backupOf(thora));
  await waitFor(() => expect(entryNames()).toEqual(['Thora']));
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open' }));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thorin' } });
  await waitFor(async () => expect(await storedNames()).toEqual(['Thorin']));
});

/** Puts Thora on the roll, then changes her name to Thorin on a sheet that cannot save. */
async function failToSaveThorin(thora = named('Thora')) {
  await openRoll(thora);
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open' }));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thorin' } });
  await screen.findByRole('alert');
}
const alerts = () => screen.queryAllByRole('alert').map((a) => a.textContent);
const NOT_SAVED = 'Not saved. Keep the app open and post a copy (backup) now.';
const toTheRoll = () => fireEvent.click(screen.getByRole('link', { name: 'Back to the roll' }));

test('an unsaved character stays in reach when the roll cannot be loaded either', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await failToSaveThorin();
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  await toTheRoll();
  await screen.findByRole('button', { name: 'Try again' });
  expect(alerts()).toEqual([
    NOT_SAVED,
    "Your characters couldn't be opened. Nothing has been deleted.",
  ]);
  await fireEvent.click(entry('Thorin').getByRole('button', { name: 'Post a copy (backup)' }));
  expect(sent.mock.lastCall![1]).toContain('"name": "Thorin"');
  await fireEvent.click(entry('Thorin').getByRole('link', { name: 'Open' }));
  expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('Thorin');
});

test('the warning shows once on every screen', async () => {
  const dain = named('Dain');
  await db.save(dain);
  await failToSaveThorin();
  expect(alerts()).toEqual([NOT_SAVED]);
  for (const hash of ['#/about', `#/c/${dain.id}`, '#/c/nobody', '#/']) {
    location.hash = hash;
    await waitFor(() => {
      expect(location.hash).toBe(hash);
      expect(alerts()).toEqual([NOT_SAVED]);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(alerts()).toEqual([NOT_SAVED]);
  }
});

test('Replace wins over a change that could not be saved', async () => {
  const thora = named('Thora');
  await failToSaveThorin(thora);
  await toTheRoll();
  await findButton(SIGN);
  await load(backupOf(thora));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: 'Replace' }));
  await waitFor(() => expect(entryNames()).toEqual(['Thora']));
  expect(alerts()).toEqual([]);
  expect(await storedNames()).toEqual(['Thora']);
});

/** Starts a delete that stays unfinished until the returned function fails or passes it. */
async function deleting(thora: Character) {
  let finish!: (ok: boolean) => void;
  const real = db.remove;
  vi.spyOn(db, 'remove').mockImplementation(
    (id) =>
      new Promise((resolve, reject) => {
        finish = (ok) => (ok ? void real(id).then(resolve, reject) : reject(new Error('broken')));
      }),
  );
  await db.save(thora);
  const done = strike(thora.id);
  done.catch(() => {});
  return { done, finish: (ok: boolean) => finish(ok) };
}

test('a change made during a delete that fails is saved', async () => {
  const thora = named('Thora');
  const { done, finish } = await deleting(thora);
  const late = keep({ ...thora, name: 'Late' });
  expect(unsaved(thora.id)?.name).toBe('Late');
  finish(false);
  await expect(done).rejects.toThrow('broken');
  await late;
  expect(await storedNames()).toEqual(['Late']);
  expect(unsaved(thora.id)).toBeUndefined();
});

test('a change made during a delete that works is dropped', async () => {
  const thora = named('Thora');
  const { done, finish } = await deleting(thora);
  const late = keep({ ...thora, name: 'Late' });
  finish(true);
  await done;
  await late;
  expect(await storedNames()).toEqual([]);
  expect(unsaved(thora.id)).toBeUndefined();
});

test('entries are newest first and say what each one is', async () => {
  await openRoll(
    named('Old'),
    {
      ...named('', '2026-03-01T00:00:00.000Z'),
      level: 3,
      speciesId: 'dwarf',
      classId: 'barbarian',
      backgroundId: 'hermit',
    },
  );
  expect(entryNames()).toEqual(['Unnamed', 'Old']);
  const text = screen.getByRole('listitem', { name: 'Unnamed' }).textContent;
  expect(text).toContain('Level 3, Dwarf, Barbarian, Not in this version');
  expect(text).toMatch(/\d+ holes in the record/);
  for (const name of ['Duplicate', 'Post a copy (backup)', 'Strike from the register (delete)']) {
    expect(entry('Old').getByRole('button', { name })).toBeDefined();
  }
});

test('entries say when they were last changed, in the words of the device', async () => {
  await openRoll(named('Thora', '2026-03-01T14:05:00.000Z'));
  const when = new Date('2026-03-01T14:05:00.000Z').toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  expect(entry('Thora').getByText(`Last changed ${when}`)).toBeDefined();
});

test('a clash gives both dates for each character', async () => {
  const [thora, dain] = [named('Thora', '2026-03-01T14:05:00.000Z'), named('Dain', '2026-03-02T09:00:00.000Z')];
  await openRoll(thora, dain);
  await load(
    backupOf(
      { ...thora, name: 'Thora Stonehand', updatedAt: '2026-02-01T08:30:00.000Z' },
      { ...dain, updatedAt: '2026-04-01T10:15:00.000Z' },
      named('Bofur'),
    ),
  );
  await screen.findByRole('dialog');
  const { lastChanged } = await import('./format');
  const rows = dialog().getAllByRole('listitem').map((li) => li.textContent);
  expect(rows).toEqual([
    `ThoraHere: last changed ${lastChanged(thora)}In the file: last changed ${lastChanged({ ...thora, updatedAt: '2026-02-01T08:30:00.000Z' })}`,
    `DainHere: last changed ${lastChanged(dain)}In the file: last changed ${lastChanged({ ...dain, updatedAt: '2026-04-01T10:15:00.000Z' })}`,
  ]);
});

test('duplicate stays on the roll and shows the copy', async () => {
  await openRoll(named('Thora'));
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Duplicate' }));
  await waitFor(() => expect(entryNames()).toEqual(['Thora (copy)', 'Thora']));
  expect(location.hash).toBe('');
  await waitFor(() =>
    expect(document.activeElement).toBe(entry('Thora (copy)').getByRole('link', { name: 'Open' })),
  );
  expect(await storedNames()).toEqual(['Thora', 'Thora (copy)']);
});

test('delete asks first; cancel keeps the character, delete removes it', async () => {
  await openRoll(named('Thora'), named('Dain'));
  const strike = () =>
    fireEvent.click(entry('Thora').getByRole('button', { name: 'Strike from the register (delete)' }));

  await strike();
  expect(dialog().getByRole('heading').textContent).toBe(
    "Delete Thora? This can't be undone unless you have a backup.",
  );
  expect(dialog().getAllByRole('button')[0]!.textContent).toBe('Cancel');
  await fireEvent.click(dialog().getByRole('button', { name: 'Cancel' }));
  expect(await storedNames()).toEqual(['Dain', 'Thora']);

  await strike();
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(entryNames()).toEqual(['Dain']));
  expect(await storedNames()).toEqual(['Dain']);
});

test('after a delete the focus goes to the next entry, or to signing the register', async () => {
  await openRoll(
    named('Third', '2026-01-01T00:00:00.000Z'),
    named('Second', '2026-01-02T00:00:00.000Z'),
    named('First', '2026-01-03T00:00:00.000Z'),
  );
  const strikeOut = async (name: string) => {
    await fireEvent.click(entry(name).getByRole('button', { name: 'Strike from the register (delete)' }));
    await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(entryNames()).not.toContain(name));
  };
  await strikeOut('First');
  await waitFor(() =>
    expect(document.activeElement).toBe(entry('Second').getByRole('link', { name: 'Open' })),
  );
  await strikeOut('Third');
  await waitFor(() => expect(document.activeElement).toBe(button(SIGN)));
});

test('a save arriving after the delete does not bring the character back', async () => {
  const thora = named('Thora');
  await openRoll(thora);
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Strike from the register (delete)' }));
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(entryNames()).toEqual([]));
  await keep({ ...thora, name: 'Late' });
  expect(await storedNames()).toEqual([]);
});

test('a delete that fails says so and keeps the character', async () => {
  await openRoll(named('Thora'));
  vi.spyOn(db, 'remove').mockRejectedValue(new Error('broken'));
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Strike from the register (delete)' }));
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Thora couldn't be deleted. Nothing was changed.",
  );
  expect(entryNames()).toEqual(['Thora']);
});

test('one unreadable record is reported', async () => {
  await db.loadAll();
  await putRaw({ id: 'x', schemaVersion: 1 });
  await openRoll();
  expect(
    screen.getByText(
      "1 character couldn't be opened. It has not been deleted. Copies you post won't include it.",
    ),
  ).toBeDefined();
  expect(screen.queryByText(/Updating the app/)).toBeNull();
});

test('two unreadable records, one from a newer app', async () => {
  await db.loadAll();
  await putRaw({ id: 'x', schemaVersion: 1 });
  await putRaw({ id: 'y', schemaVersion: 2 });
  await openRoll();
  expect(
    screen.getByText(
      "2 characters couldn't be opened. They have not been deleted. Updating the app may help. Copies you post won't include them.",
    ),
  ).toBeDefined();
});

test('a failed load is not an empty roll, and can be tried again', async () => {
  await db.save(named('Thora'));
  vi.spyOn(db, 'loadAll').mockRejectedValueOnce(new Error('broken'));
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your characters couldn't be opened. Nothing has been deleted.",
  );
  expect(screen.queryByRole('button', { name: SIGN })).toBeNull();
  await fireEvent.click(button('Try again'));
  await findButton(SIGN);
  expect(entryNames()).toEqual(['Thora']);
});

test('posts a copy of one, or of everything', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await openRoll(named('Thora'), named('Dain', '2026-02-01T00:00:00.000Z'));
  const read = async () => {
    await waitFor(() => expect(sent).toHaveBeenCalled());
    const [filename, text] = sent.mock.lastCall!;
    sent.mockClear();
    const result = readBackup(text);
    return { filename, names: result.ok ? result.characters.map((c) => c.name) : result.message };
  };
  await fireEvent.click(entry('Thora').getByRole('button', { name: 'Post a copy (backup)' }));
  expect(await read()).toMatchObject({ names: ['Thora'], filename: expect.stringMatching(/^thora-/) });
  await fireEvent.click(button('Post a copy of everything (backup)'));
  expect(await read()).toMatchObject({
    names: ['Dain', 'Thora'],
    filename: expect.stringMatching(/^pathazar-backup-/),
  });
});

test('the open sheet posts the version on screen, saved or not', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await openRoll();
  await fireEvent.click(button(SIGN));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thora' } });
  await fireEvent.click(button('Post a copy (backup)'));
  expect(sent.mock.lastCall![0]).toMatch(/^thora-/);
  expect(sent.mock.lastCall![1]).toContain('"name": "Thora"');
});

test('loads a backup straight away when nothing clashes, more than once', async () => {
  const persist = vi.spyOn(db, 'requestPersistence').mockResolvedValue(true);
  await openRoll();
  await load(backupOf(named('Thora'), named('Dain')));
  await waitFor(() => expect(entryNames().sort()).toEqual(['Dain', 'Thora']));
  expect(screen.getByRole('status').textContent).toBe('2 characters loaded.');
  expect(persist).toHaveBeenCalledTimes(1);
  expect(fileInput().value).toBe('');
  await load(backupOf(named('Bofur')));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('1 character loaded.'));
});

test.each([
  ['not a backup', 'hello', "This isn't a Pathazar backup file. Nothing was changed."],
  ['empty', backupOf(), 'This backup has no characters in it. Nothing was changed.'],
])('refuses a file that is %s', async (_, text, message) => {
  await openRoll(named('Thora'));
  await load(text);
  expect((await screen.findByRole('alert')).textContent).toBe(message);
  expect(await storedNames()).toEqual(['Thora']);
});

test('a file that cannot be read gets a plain message', async () => {
  await openRoll();
  await load(() => Promise.reject(new Error('gone')));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "That file couldn't be read. Nothing was changed.",
  );
});

test('says when the characters cannot be saved', async () => {
  await openRoll();
  vi.spyOn(db, 'saveMany').mockRejectedValue(new Error('disk full'));
  await load(backupOf(named('Thora')));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "The characters couldn't be saved. Nothing was changed.",
  );
});

test.each([
  ['Cancel', ['Changed since']],
  ['Replace', ['Dain', 'Thora']],
  ['Keep both', ['Changed since', 'Dain', 'Thora']],
])('a clash asks once; %s', async (answer, names) => {
  const thora = named('Thora');
  await openRoll({ ...thora, name: 'Changed since' });
  await load(backupOf(thora, named('Dain')));
  await screen.findByRole('dialog');
  expect(dialog().getByRole('heading').textContent).toBe('Some of these characters are already here.');
  expect(within(dialog().getByRole('listitem')).getByText('Changed since')).toBeDefined();
  expect(dialog().getByText(/Replace overwrites the ones here/)).toBeDefined();
  expect(dialog().getAllByRole('button')[0]!.textContent).toBe('Cancel');
  await fireEvent.click(dialog().getByRole('button', { name: answer }));
  await waitFor(() => expect(entryNames().sort()).toEqual(names));
  expect(await storedNames()).toEqual(names);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a record that cannot be opened is never written over', async () => {
  await db.loadAll();
  const unreadable = { id: 'x', schemaVersion: 2 };
  await putRaw(unreadable);
  await openRoll();
  await load(backupOf({ ...named('Thora'), id: 'x' }));
  await waitFor(() => expect(entryNames()).toEqual(['Thora']));
  const raw = await openDB('pathazar');
  expect(await raw.get('characters', 'x')).toEqual(unreadable);
  raw.close();
});

test('imported text is shown as text', async () => {
  await openRoll();
  await load(backupOf(named('<img src=x onerror=alert(1)>')));
  await waitFor(() => expect(entryNames()).toEqual(['<img src=x onerror=alert(1)>']));
  expect(document.querySelector('img')).toBeNull();
});

test('an id with awkward characters still opens', async () => {
  await openRoll({ ...named('Thora'), id: 'a/b #?%' });
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open' }));
  expect((await screen.findByLabelText<HTMLInputElement>('Name')).value).toBe('Thora');
});

test('an unknown character says so and links to the roll', async () => {
  location.hash = '#/c/nobody';
  render(<App />);
  expect(await screen.findByText("That character isn't here.")).toBeDefined();
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the roll' }));
  await findButton(SIGN);
});

test('the about page gives the attribution and disclaimer', async () => {
  await openRoll();
  await fireEvent.click(screen.getByRole('link', { name: 'About this register' }));
  await screen.findByRole('heading', { name: 'About this register' });
  const text = [...document.querySelectorAll('p')].map((p) => p.textContent);
  expect(text).toContain(ATTRIBUTION);
  expect(text).toContain(DISCLAIMER);
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
    'https://www.dndbeyond.com/srd',
    'https://creativecommons.org/licenses/by/4.0/legalcode',
    '#/',
  ]);
});
