import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { deleteDB, openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { makeBackup, readBackup } from '../character/backup';
import { newCharacter, type Character } from '../character/model';
import { copyOf, newHomebrew, type Homebrew, type HomebrewKind } from '../homebrew/model';
import { ATTRIBUTION, DISCLAIMER } from '../content/attribution';
import type { Picture } from '../character/picture';
import type { Monster } from '../monsters/model';
import * as db from '../storage/db';
import { fillOf, pictureOf } from '../test/pictures';
import { clatterjaw, misterLid, soggyBottom } from '../test/monsters';
import { choose, openMenu } from '../test/roll';
import { App } from './App';
import * as download from './download';
import { lastChanged } from './format';
import { heldHomebrew, homebrewKeeper } from './heldHomebrew';
import { BOOTH } from './home/booth';
import * as shrinking from './pictures/shrink';
import { postEverything, postHomebrew, postMonster } from './postCopy';
import { keep, loadLatest, monsterKeeper, reset, strike, unsaved } from './unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  await db.loadAll(); // creates the store
  const raw = await openDB('pathazar');
  await raw.clear('characters');
  await raw.clear('homebrew');
  await raw.clear('meta');
  raw.close();
});
afterEach(() => {
  vi.useRealTimers();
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
const ADD_MISSING = "Add only what's missing";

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
const backupOf = (...cs: Character[]) => makeBackup({ characters: cs, homebrew: [], monsters: [], pictures: new Map() }, new Date(), 'all').text;

test('an empty roll offers to sign, and says where characters are kept', async () => {
  await openRoll();
  expect(
    screen.getByText(
      "Characters, homebrew and monsters are kept only on this device. Clearing Chrome's data erases them, so post a copy (backup) regularly.",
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
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thorin' } });
  await screen.findByRole('alert');
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the roll' }));
  await findButton(SIGN);
  expect(entryNames()).toEqual(['Thorin']);
  expect(screen.getByRole('alert').textContent).toMatch(/^Not saved/);
  await fireEvent.click(entry('Thorin').getByRole('link', { name: 'Open Thorin' }));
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
  await choose('Thora', 'Strike from the register (delete)');
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(entryNames()).toEqual([]));
  await load(backupOf(thora));
  await waitFor(() => expect(entryNames()).toEqual(['Thora']));
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thorin' } });
  await waitFor(async () => expect(await storedNames()).toEqual(['Thorin']));
});

/** Puts Thora on the roll, then changes her name to Thorin on a sheet that cannot save. */
async function failToSaveThorin(thora = named('Thora')) {
  await openRoll(thora);
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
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
  await waitFor(() => expect(sent.mock.lastCall![1]).toContain('"name": "Thorin"'));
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
  expect(text).toContain('Level 3 Dwarf Barbarian');
  expect(text).toMatch(/\d+ holes to fill/);
  await openMenu('Old');
  expect(dialog().getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Add a picture', 'Duplicate', 'Post a copy (backup)', 'Strike from the register (delete)', 'Close',
  ]);
});

test('the box of each entry says when it was last changed, in the words of the device', async () => {
  await openRoll(named('Thora', '2026-03-01T14:05:00.000Z'));
  const when = new Date('2026-03-01T14:05:00.000Z').toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  await openMenu('Thora');
  expect(dialog().getByText(`Last changed ${when}`)).toBeDefined();
});

test('a clash gives both dates for each character', async () => {
  const [thora, dain] = [named('Thora', '2026-03-01T14:05:00.000Z'), named('Dain', '2026-03-02T09:00:00.000Z')];
  await openRoll(thora, dain);
  await load(
    backupOf(
      { ...thora, name: 'Thora Stonehand', updatedAt: '2026-02-01T08:30:00.000Z' },
      { ...dain, level: 2, updatedAt: '2026-04-01T10:15:00.000Z' },
      named('Bofur'),
    ),
  );
  await screen.findByRole('dialog');
  const { lastChanged } = await import('./format');
  const rows = dialog().getAllByRole('listitem').map((li) => li.textContent);
  expect(rows).toEqual([
    `Character: ThoraHere: last changed ${lastChanged(thora)}In the file: last changed ${lastChanged({ ...thora, updatedAt: '2026-02-01T08:30:00.000Z' })}`,
    `Character: DainHere: last changed ${lastChanged(dain)}In the file: last changed ${lastChanged({ ...dain, updatedAt: '2026-04-01T10:15:00.000Z' })}`,
  ]);
});

test('duplicate stays on the roll and shows the copy', async () => {
  await openRoll(named('Thora'));
  await choose('Thora', 'Duplicate');
  await waitFor(() => expect(entryNames()).toEqual(['Thora (copy)', 'Thora']));
  expect(location.hash).toBe('');
  await waitFor(() =>
    expect(document.activeElement).toBe(entry('Thora (copy)').getByRole('link', { name: 'Open Thora (copy)' })),
  );
  expect(await storedNames()).toEqual(['Thora', 'Thora (copy)']);
});

test('delete asks first; cancel keeps the character, delete removes it', async () => {
  await openRoll(named('Thora'), named('Dain'));
  const strike = () =>
    choose('Thora', 'Strike from the register (delete)');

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
    await choose(name, 'Strike from the register (delete)');
    await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(entryNames()).not.toContain(name));
  };
  await strikeOut('First');
  await waitFor(() =>
    expect(document.activeElement).toBe(entry('Second').getByRole('link', { name: 'Open Second' })),
  );
  await strikeOut('Third');
  await waitFor(() => expect(document.activeElement).toBe(button(SIGN)));
});

test('a save arriving after the delete does not bring the character back', async () => {
  const thora = named('Thora');
  await openRoll(thora);
  await choose('Thora', 'Strike from the register (delete)');
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(entryNames()).toEqual([]));
  await keep({ ...thora, name: 'Late' });
  expect(await storedNames()).toEqual([]);
});

test('a delete that fails says so and keeps the character', async () => {
  await openRoll(named('Thora'));
  vi.spyOn(db, 'remove').mockRejectedValue(new Error('broken'));
  await choose('Thora', 'Strike from the register (delete)');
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
  await choose('Thora', 'Post a copy (backup)');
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
  await waitFor(() => expect(sent).toHaveBeenCalled());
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
  ['empty', backupOf(), 'This backup is empty. Nothing was changed.'],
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

test('says when the backup cannot be saved here', async () => {
  await openRoll();
  vi.spyOn(db, 'saveAll').mockRejectedValue(new Error('disk full'));
  await load(backupOf(named('Thora')));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "The backup couldn't be loaded. Nothing was changed.",
  );
});

test.each([
  ['Cancel', ['Changed since']],
  [ADD_MISSING, ['Changed since', 'Dain']],
  ['Replace', ['Dain', 'Thora']],
  ['Keep both', ['Changed since', 'Dain', 'Thora']],
])('a clash asks once; %s', async (answer, names) => {
  const thora = named('Thora');
  await openRoll({ ...thora, name: 'Changed since' });
  await load(backupOf(thora, named('Dain')));
  await screen.findByRole('dialog');
  expect(dialog().getByRole('heading').textContent).toBe('Some of these are already here.');
  expect(within(dialog().getByRole('listitem')).getByText('Changed since')).toBeDefined();
  expect(
    dialog().getByText('Replace overwrites the ones here, and undoes anything done to them since the file was made.'),
  ).toBeDefined();
  expect(dialog().getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancel', ADD_MISSING, 'Replace', 'Keep both']);
  expect(button(ADD_MISSING).className).toBe('primary');
  expect(dialog().queryByText(/If homebrew is replaced/)).toBeNull();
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
  expect(document.querySelectorAll('img:not(.booth img)')).toHaveLength(0);
});

test('an id with awkward characters still opens', async () => {
  await openRoll({ ...named('Thora'), id: 'a/b #?%' });
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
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
  await fireEvent.click(screen.getByRole('link', { name: 'About' }));
  await screen.findByRole('heading', { name: 'About this register' });
  const text = [...document.querySelectorAll('p')].map((p) => p.textContent);
  expect(text).toContain(ATTRIBUTION);
  expect(text).toContain(DISCLAIMER);
  expect(text).toContain('Your characters, homebrew and monsters, and the pictures you add, stay on this device. They are also in the copies you post (backup).');
  expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
    'https://www.dndbeyond.com/srd',
    'https://creativecommons.org/licenses/by/4.0/legalcode',
    '#/',
  ]);
});

const brewed = (kind: HomebrewKind, name: string, change: object = {}): Homebrew => {
  const h = newHomebrew(kind);
  return { ...h, updatedAt: '2026-01-01T00:00:00.000Z', item: { ...h.item, name, ...change } } as Homebrew;
};
const fileOf = (characters: Character[], homebrew: Homebrew[]) =>
  makeBackup({ characters, homebrew, monsters: [], pictures: new Map() }, new Date(), 'all').text;
const storedHomebrew = async () => (await db.loadAll()).homebrew;
const status = () => screen.getByRole('status').textContent;
const loaded = (text: string) => waitFor(() => expect(status()).toBe(text));
const sending = () => vi.spyOn(download, 'downloadText').mockImplementation(() => {});
async function sentFile(sent: ReturnType<typeof sending>) {
  await waitFor(() => expect(sent).toHaveBeenCalled());
  const [filename, text] = sent.mock.lastCall!;
  sent.mockClear();
  const read = readBackup(text);
  if (!read.ok) throw new Error(read.message);
  return { filename, characters: read.characters.map((c) => c.name), homebrew: read.homebrew.map((h) => h.item.name) };
}
const POST_ALL = 'Post a copy of everything (backup)';
const POST_ONE = 'Post a copy (backup)';

/** Makes only the homebrew impossible to read. */
function breakHomebrew() {
  const getAll = IDBObjectStore.prototype.getAll;
  return vi.spyOn(IDBObjectStore.prototype, 'getAll').mockImplementation(function (this: IDBObjectStore) {
    if (this.name === 'homebrew') throw new DOMException('damaged', 'DataError');
    return getAll.call(this);
  });
}

test('everything means unused homebrew too, and one character brings only what it uses', async () => {
  const sent = sending();
  const [used, unused] = [brewed('species', 'Turnipfolk'), brewed('background', 'Lamplighter')];
  await db.saveAll({ characters: [], homebrew: [used, unused] });
  await openRoll({ ...named('Thora'), speciesId: used.id });
  await fireEvent.click(button(POST_ALL));
  const all = await sentFile(sent);
  expect(all).toMatchObject({ filename: expect.stringMatching(/^pathazar-backup-/), characters: ['Thora'] });
  expect(all.homebrew.sort()).toEqual(['Lamplighter', 'Turnipfolk']);
  await choose('Thora', POST_ONE);
  expect(await sentFile(sent)).toMatchObject({
    filename: expect.stringMatching(/^thora-/), characters: ['Thora'], homebrew: ['Turnipfolk'],
  });
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await fireEvent.click(await findButton(POST_ONE));
  expect(await sentFile(sent)).toMatchObject({ characters: ['Thora'], homebrew: ['Turnipfolk'] });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('homebrew can be backed up when there are no characters', async () => {
  const sent = sending();
  await db.saveHomebrew(brewed('species', 'Turnipfolk'));
  await openRoll();
  await fireEvent.click(button(POST_ALL));
  expect(await sentFile(sent)).toMatchObject({ characters: [], homebrew: ['Turnipfolk'] });
});

test('one homebrew item can be posted alone, and a subclass brings its class', async () => {
  const sent = sending();
  const toll = brewed('class', 'Toll Keeper');
  const collector = brewed('subclass', 'Collector', { classId: toll.id });
  await db.saveAll({ characters: [named('Thora')], homebrew: [toll, collector, brewed('species', 'Turnipfolk')] });
  await loadLatest();
  expect(postHomebrew(toll)).toBeNull();
  expect(await sentFile(sent)).toMatchObject({ filename: expect.stringMatching(/^toll-keeper-/), characters: [], homebrew: ['Toll Keeper'] });
  expect(postHomebrew(collector)).toBeNull();
  expect(await sentFile(sent)).toMatchObject({ filename: expect.stringMatching(/^collector-/), homebrew: ['Collector', 'Toll Keeper'] });
  await homebrewKeeper.strike(toll.id);
  expect(postHomebrew(collector)).toBe(
    "Collector belongs to a homebrew class that is not in the file you just posted, because it couldn't be read or has been deleted.",
  );
});

test('a backup says so when homebrew could not be read', async () => {
  const sent = sending();
  const folk = brewed('species', 'Turnipfolk');
  await db.saveHomebrew(folk);
  breakHomebrew();
  await openRoll({ ...named('Thora'), speciesId: folk.id }, named('Dain'));
  await fireEvent.click(button(POST_ALL));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your homebrew couldn't be read, so it is not in the file you just posted.",
  );
  expect(await sentFile(sent)).toMatchObject({ homebrew: [] });
  await choose('Dain', POST_ONE);
  await sentFile(sent);
  expect(screen.queryByRole('alert')).toBeNull();
  const missing = "Thora uses homebrew that is not in the file you just posted, because it couldn't be read or has been deleted.";
  await choose('Thora', POST_ONE);
  expect((await screen.findByRole('alert')).textContent).toBe(missing);
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await screen.findByLabelText('Name');
  await fireEvent.click(button(POST_ONE));
  expect((await screen.findByRole('alert')).textContent).toBe(missing);
});

test('homebrew read earlier still goes in the file when it cannot be read now', async () => {
  const sent = sending();
  await db.saveHomebrew(brewed('species', 'Turnipfolk'));
  await openRoll(named('Thora'));
  breakHomebrew();
  await fireEvent.click(button(POST_ALL));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your homebrew couldn't be read just now. The file you just posted has only what was last read, so some may be missing or out of date.",
  );
  expect(await sentFile(sent)).toMatchObject({ homebrew: ['Turnipfolk'] });
});

test('loads homebrew with characters or without, and counts both', async () => {
  await openRoll();
  const folk = brewed('species', 'Turnipfolk');
  const toll = brewed('class', 'Toll Keeper');
  await load(fileOf([{ ...named('Thora'), speciesId: folk.id }], [folk, toll]));
  await loaded('1 character and 2 homebrew items loaded.');
  // At once, without coming back to the screen.
  expect(screen.getByText('Level 1 Turnipfolk')).toBeDefined();
  await load(fileOf([], [brewed('background', 'Lamplighter')]));
  await loaded('1 homebrew item loaded.');
  expect((await storedHomebrew()).map((h) => h.item.name).sort()).toEqual(['Lamplighter', 'Toll Keeper', 'Turnipfolk']);
  await load(fileOf([], [{ ...folk, updatedAt: '2026-02-02T00:00:00.000Z' }]));
  await loaded('Everything in this file is already here. Nothing was changed.');
});

test('the question says what each thing is, and shows names as text', async () => {
  const homebrew = (['species', 'background', 'class', 'subclass'] as const).map((kind) =>
    brewed(kind, kind === 'class' ? '' : `<b>${kind}</b>`),
  );
  const same = brewed('species', 'Same');
  await db.saveAll({ characters: [], homebrew: [...homebrew, same] });
  const [thora, dain] = [named('Thora'), named('Dain')];
  await openRoll(thora, dain);
  const changed = homebrew.map((h) => ({ ...h, item: { ...h.item, description: 'New' } }) as Homebrew);
  await load(fileOf([{ ...thora, level: 2 }, dain], [...changed, same]));
  await screen.findByRole('dialog');
  expect(dialog().getAllByRole('listitem').map((li) => li.querySelector('.clash-name')!.textContent)).toEqual([
    'Character: Thora', 'Species: <b>species</b>', 'Background: <b>background</b>', 'Class: Unnamed class', 'Subclass: <b>subclass</b>',
  ]);
  expect(dialog().getByRole('list').querySelector('b')).toBeNull();
  expect(dialog().getByText('If homebrew is replaced, characters here that use it will change to match.')).toBeDefined();
});

test.each([
  ['Replace', [35]],
  ['Keep both', [25, 35]],
])('homebrew that differs is asked about; %s', async (answer, speeds) => {
  const mine = brewed('species', 'Turnipfolk', { speed: 25 });
  const theirs = { ...mine, item: { ...mine.item, speed: 35 } } as Homebrew;
  await db.saveHomebrew(mine);
  const here = { ...named('Here'), speciesId: mine.id };
  await openRoll(here);
  await load(fileOf([{ ...named('Visitor'), speciesId: mine.id }], [theirs]));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: answer }));
  await loaded('1 character and 1 homebrew item loaded.');
  const all = await storedHomebrew();
  expect(all.map((h) => (h.item as { speed: number }).speed).sort()).toEqual(speeds);
  const speedOf = async (name: string) => {
    const c = (await stored()).find((o) => o.name === name)!;
    return all.find((h) => h.id === c.speciesId)!.item;
  };
  expect(await speedOf('Visitor')).toMatchObject({ speed: 35 });
  expect(await speedOf('Here')).toMatchObject({ speed: answer === 'Replace' ? 35 : 25 });
  expect((await stored()).find((c) => c.name === 'Here')).toEqual(here);
});

const ALL_HERE = 'Everything in this file is already here. Nothing was changed.';

test('a full backup brings back a deleted species without undoing what was done to its character since', async () => {
  const sent = sending();
  const folk = brewed('species', 'Turnipfolk', { speed: 25 });
  await db.saveHomebrew(folk);
  await openRoll({ ...named('Thora'), speciesId: folk.id }, named('Dain'));
  await fireEvent.click(button(POST_ALL));
  await waitFor(() => expect(sent).toHaveBeenCalled());
  const file = sent.mock.lastCall![1];

  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await fireEvent.input(await screen.findByLabelText('Name'), { target: { value: 'Thora the Bold' } });
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the roll' }));
  await findButton(SIGN);
  await waitFor(async () => expect(await storedNames()).toEqual(['Dain', 'Thora the Bold']));
  const before = await stored();
  await homebrewKeeper.strike(folk.id);
  await screen.findByText(/Not in the register any more/);

  await load(file);
  await screen.findByRole('dialog');
  // Dain is just as he was, and the species is new here.
  expect(dialog().getAllByRole('listitem')).toHaveLength(1);
  await fireEvent.click(dialog().getByRole('button', { name: ADD_MISSING }));
  await loaded('1 homebrew item loaded.');
  expect(await storedHomebrew()).toEqual([folk]);
  expect(await stored()).toEqual(before);
  expect(entry('Thora the Bold').getByText('Level 1 Turnipfolk')).toBeDefined();
  expect((await db.readMeta()).loadedSince).toEqual([folk.id]);
});

test('a file with nothing new or different says so without asking', async () => {
  const [thora, folk] = [named('Thora'), brewed('species', 'Turnipfolk')];
  await db.saveHomebrew(folk);
  await openRoll(thora);
  await load(fileOf([{ ...thora, updatedAt: LATER }], [folk]));
  await loaded(ALL_HERE);
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(await stored()).toEqual([thora]);
  expect((await db.readMeta()).loadedSince).toEqual([]);
});

test('says so when nothing in the file was missing', async () => {
  const thora = named('Thora');
  await openRoll(thora);
  await load(backupOf({ ...thora, level: 2 }));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: ADD_MISSING }));
  await loaded('Nothing in this file was missing here. Nothing was changed.');
  expect(await stored()).toEqual([thora]);
  expect((await db.readMeta()).loadedSince).toEqual([]);
});

test.each(['after a wipe', 'after a failed save'])('adding what is missing stores what is only in memory %s, as it is here', async (how) => {
  const older = brewed('species', 'Turnipfolk', { speed: 25 });
  const newer = { ...older, item: { ...older.item, speed: 35 } } as Homebrew;
  if (how === 'after a wipe') await db.saveHomebrew(newer);
  await openRoll();
  if (how === 'after a wipe') await deleteDB('pathazar');
  else {
    const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
    await homebrewKeeper.keep(newer).catch(() => {});
    save.mockRestore();
  }
  const visitor = { ...named('Visitor'), speciesId: older.id };
  await load(fileOf([visitor], [older]));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: ADD_MISSING }));
  // His own version did not come from the file.
  await loaded('1 character loaded.');
  expect(await storedHomebrew()).toEqual([newer]);
  expect(await stored()).toEqual([visitor]);
  expect((await db.readMeta()).loadedSince).toEqual([visitor.id]);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('adding what is missing stores a character change that could not be saved', async () => {
  const thora = named('Thora');
  await failToSaveThorin(thora);
  await toTheRoll();
  await findButton(SIGN);
  await load(backupOf(thora, named('Dain')));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: ADD_MISSING }));
  await loaded('1 character loaded.');
  expect(await storedNames()).toEqual(['Dain', 'Thorin']);
  expect(alerts()).toEqual([]);
});

test('a character only in memory is stored by loading the same from a file', async () => {
  await failToSaveThorin(named('Thora'));
  await toTheRoll();
  await findButton(SIGN);
  await load(backupOf((await loadLatest()).characters[0]!));
  await loaded('1 character loaded.');
  expect(await storedNames()).toEqual(['Thorin']);
  expect(alerts()).toEqual([]);
});

test('what is in memory is never stored over a record that cannot be opened', async () => {
  const folk = brewed('species', 'Turnipfolk');
  await openRoll();
  const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
  await homebrewKeeper.keep(folk).catch(() => {});
  save.mockRestore();
  const raw = await openDB('pathazar');
  const unreadable = { ...folk, schemaVersion: 4 };
  await raw.put('homebrew', unreadable);
  raw.close();
  await load(fileOf([], [folk]));
  await loaded('1 homebrew item loaded.');
  const after = await openDB('pathazar');
  const found = await after.get('homebrew', folk.id);
  after.close();
  expect(found).toEqual(unreadable);
});

test('homebrew deleted in this window and brought back saves its changes again', async () => {
  const folk = brewed('species', 'Turnipfolk');
  await db.saveHomebrew(folk);
  await openRoll();
  await homebrewKeeper.strike(folk.id);
  await load(fileOf([], [folk]));
  await loaded('1 homebrew item loaded.');
  await homebrewKeeper.keep({ ...folk, item: { ...folk.item, name: 'Swedefolk' } } as Homebrew);
  expect((await storedHomebrew()).map((h) => h.item.name)).toEqual(['Swedefolk']);
});

test('Replace wins over a homebrew change that could not be saved', async () => {
  const folk = brewed('species', 'Turnipfolk');
  await db.saveHomebrew(folk);
  await openRoll();
  const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
  await homebrewKeeper.keep({ ...folk, item: { ...folk.item, name: 'Swedefolk' } } as Homebrew).catch(() => {});
  save.mockRestore();
  await load(fileOf([], [folk]));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: 'Replace' }));
  await loaded('1 homebrew item loaded.');
  expect(heldHomebrew().items.map((h) => h.item.name)).toEqual(['Turnipfolk']);
  expect(screen.queryByRole('alert')).toBeNull();
});

test.each(['after a wipe', 'after a failed save'])('homebrew only in memory %s is stored by loading the same from a file', async (how) => {
  const folk = brewed('species', 'Turnipfolk');
  if (how === 'after a wipe') await db.saveHomebrew(folk);
  await openRoll();
  if (how === 'after a wipe') await deleteDB('pathazar');
  else {
    const save = vi.spyOn(db, 'saveHomebrew').mockRejectedValue(new Error('disk full'));
    await homebrewKeeper.keep(folk).catch(() => {});
    save.mockRestore();
  }
  await load(fileOf([], [folk]));
  await loaded('1 homebrew item loaded.');
  expect((await storedHomebrew()).map((h) => h.item.name)).toEqual(['Turnipfolk']);
});

test('homebrew that cannot be opened is never written over', async () => {
  const folk = brewed('species', 'Turnipfolk');
  await openRoll();
  const raw = await openDB('pathazar');
  const unreadable = { ...folk, schemaVersion: 4 };
  await raw.put('homebrew', unreadable);
  await load(fileOf([{ ...named('Thora'), speciesId: folk.id }], [folk]));
  await loaded('1 character and 1 homebrew item loaded.');
  expect(await raw.get('homebrew', folk.id)).toEqual(unreadable);
  raw.close();
  expect(screen.getByText('Level 1 Turnipfolk')).toBeDefined();
});

test('a file with homebrew is refused while the homebrew here cannot be read, as it might write over some', async () => {
  const folk = brewed('species', 'Turnipfolk', { speed: 25 });
  await db.saveHomebrew(folk);
  const broken = breakHomebrew();
  await openRoll();
  await load(fileOf([named('Thora')], [copyOf('species', folk.item as never), { ...folk, item: { ...folk.item, speed: 5 } } as Homebrew]));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "This file has homebrew in it, and the homebrew already here couldn't be read, so loading it might write over some. Nothing was changed.",
  );
  expect(await storedNames()).toEqual([]);
  await load(backupOf(named('Dain')));
  await loaded('1 character loaded.');
  broken.mockRestore();
  expect(await storedHomebrew()).toEqual([folk]);
});

const lastRead = (what: string, has: string) =>
  `Your ${what} couldn't be read just now. The file you just posted has ${has}.`;

test('a copy posted when the database cannot be read says it may be out of date', async () => {
  const sent = sending();
  const folk = brewed('species', 'Turnipfolk');
  await db.saveHomebrew(folk);
  await openRoll({ ...named('Thora'), speciesId: folk.id });
  const broken = vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  await fireEvent.click(button(POST_ALL));
  expect(await sentFile(sent)).toMatchObject({ characters: ['Thora'], homebrew: ['Turnipfolk'] });
  expect((await screen.findByRole('alert')).textContent).toBe(
    lastRead('characters and homebrew', 'only what was last read, so some may be missing or out of date'),
  );
  await choose('Thora', POST_ONE);
  await sentFile(sent);
  expect((await screen.findByRole('alert')).textContent).toBe(
    lastRead('characters', 'Thora as last read, so it may be out of date'),
  );
  broken.mockRestore();
  await fireEvent.click(button(POST_ALL));
  await sentFile(sent);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('a character posted with homebrew that was only read earlier says so', async () => {
  const sent = sending();
  const folk = brewed('species', 'Turnipfolk');
  await db.saveHomebrew(folk);
  await openRoll({ ...named('Thora'), speciesId: folk.id });
  breakHomebrew();
  await choose('Thora', POST_ONE);
  expect(await sentFile(sent)).toMatchObject({ homebrew: ['Turnipfolk'] });
  expect((await screen.findByRole('alert')).textContent).toBe(
    lastRead('homebrew', 'it as last read, so it may be out of date'),
  );
});

test('a copy of everything is complete only if all of it was read just now', async () => {
  sending();
  await db.saveHomebrew(brewed('species', 'Turnipfolk'));
  await loadLatest();
  expect(await postEverything([], true, [], true)).toEqual({ complete: true, warning: null });
  expect((await postEverything([], false, [], true)).complete).toBe(false);
  breakHomebrew();
  await loadLatest();
  expect((await postEverything([], true, [], true)).complete).toBe(false);
});

const NEVER = "You haven't made a full backup yet.";
const ONE_CHANGE = '1 thing has changed since your last full backup.';
const CHECK = 'Check that the file is in your Downloads.';
const reminder = () => screen.queryByText(/full backup/)?.textContent ?? null;
const lastBackup = async () => (await db.readMeta()).lastFullBackup;
const backedUp = (at: string) => db.writeMeta({ lastFullBackup: at });
const postAll = () => fireEvent.click(button(POST_ALL));

test('there is no backup reminder while nothing has been made', async () => {
  await openRoll();
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(reminder()).toBeNull();
});

test('posting everything resets the reminder and says to check Downloads', async () => {
  const sent = sending();
  await db.saveHomebrew(brewed('species', 'Turnipfolk'));
  await openRoll(named('Thora'));
  await waitFor(() => expect(reminder()).toBe(NEVER));
  await postAll();
  await sentFile(sent);
  await screen.findByText(CHECK);
  await waitFor(() => expect(reminder()).toBeNull());
  expect(await lastBackup()).not.toBeNull();
});

test('the reminder counts characters and homebrew changed since the last full backup', async () => {
  await backedUp('2026-02-01T00:00:00.000Z');
  await db.saveHomebrew({ ...brewed('species', 'Turnipfolk'), updatedAt: '2026-03-01T00:00:00.000Z' });
  await openRoll(named('Thora', '2026-03-01T00:00:00.000Z'), named('Dain'), named('Bram'));
  await waitFor(() => expect(reminder()).toBe('2 things have changed since your last full backup.'));
});

test('a change made while the file is being posted still counts', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-05-01T00:00:00.000Z');
  sending();
  await openRoll(named('Thora'));
  const real = db.loadAll;
  vi.spyOn(db, 'loadAll').mockImplementationOnce(async () => {
    const loaded = await real();
    vi.setSystemTime('2026-05-01T00:00:01.000Z');
    await db.save(named('Dain', new Date().toISOString()));
    vi.setSystemTime('2026-05-01T00:00:02.000Z');
    return loaded;
  });
  await postAll();
  await screen.findByText(CHECK);
  window.dispatchEvent(new Event('focus'));
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
});

test('a copy of one character does not reset the reminder', async () => {
  const sent = sending();
  await openRoll(named('Thora'));
  await waitFor(() => expect(reminder()).toBe(NEVER));
  await choose('Thora', POST_ONE);
  await sentFile(sent);
  expect(reminder()).toBe(NEVER);
  expect(await lastBackup()).toBeNull();
});

test('a download that fails to start does not reset the reminder', async () => {
  vi.spyOn(download, 'downloadText').mockImplementation(() => {
    throw new Error('blocked');
  });
  await openRoll(named('Thora'));
  await postAll();
  expect((await screen.findByRole('alert')).textContent).toBe("The backup couldn't be posted. Nothing was changed.");
  expect(screen.queryByText(CHECK)).toBeNull();
  expect(reminder()).toBe(NEVER);
  expect(await lastBackup()).toBeNull();
});

test('a full copy that may be incomplete does not reset the reminder', async () => {
  const sent = sending();
  await openRoll(named('Thora'));
  await waitFor(() => expect(reminder()).toBe(NEVER));
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  await postAll();
  await sentFile(sent);
  await screen.findByRole('alert');
  expect(screen.queryByText(CHECK)).toBeNull();
  expect(reminder()).toBe(NEVER);
  expect(await lastBackup()).toBeNull();
});

test('the roll and the backup work when the backup date cannot be read', async () => {
  const sent = sending();
  vi.spyOn(db, 'readMeta').mockRejectedValue(new Error('broken'));
  await openRoll(named('Thora'));
  expect(entryNames()).toEqual(['Thora']);
  expect(reminder()).toBeNull();
  await postAll();
  await sentFile(sent);
  await screen.findByText(CHECK);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('the reminder stays when the backup date cannot be saved', async () => {
  const sent = sending();
  const write = vi.spyOn(db, 'writeMeta').mockRejectedValue(new Error('disk full'));
  await openRoll(named('Thora'));
  await postAll();
  await sentFile(sent);
  await screen.findByText(CHECK);
  await waitFor(() => expect(write).toHaveBeenCalled());
  expect(reminder()).toBe(NEVER);
  expect(screen.queryByRole('alert')).toBeNull();
});

test('the reminder is brought up to date on return, after another window posts a backup', async () => {
  await openRoll(named('Thora'));
  await waitFor(() => expect(reminder()).toBe(NEVER));
  await backedUp('2026-02-01T00:00:00.000Z');
  window.dispatchEvent(new Event('focus'));
  await waitFor(() => expect(reminder()).toBeNull());
});

const LATER = '2026-06-01T00:00:00.000Z';

test('older homebrew loaded after a full backup counts, until the next full backup', async () => {
  sending();
  await backedUp(LATER);
  await openRoll();
  await load(fileOf([], [brewed('species', 'Turnipfolk')]));
  await loaded('1 homebrew item loaded.');
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
  expect(await lastBackup()).toBe(LATER);
  expect((await storedHomebrew())[0]!.updatedAt).toBe('2026-01-01T00:00:00.000Z');
  await postAll();
  await screen.findByText(CHECK);
  await waitFor(() => expect(reminder()).toBeNull());
  expect((await db.readMeta()).loadedSince).toEqual([]);
});

test.each(['Replace', 'Keep both'])('%s with an older version of a character counts once', async (answer) => {
  const thora = named('Thora');
  await backedUp(LATER);
  await openRoll({ ...thora, name: 'Thorin', updatedAt: '2026-02-01T00:00:00.000Z' });
  await load(backupOf(thora));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: answer }));
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
});

test('a loaded item that has been deleted does not count', async () => {
  await backedUp(LATER);
  await openRoll();
  await load(backupOf(named('Thora')));
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
  await choose('Thora', 'Strike from the register (delete)');
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(reminder()).toBeNull());
});

test('a load succeeds as usual when the list of what was loaded cannot be saved', async () => {
  const note = vi.spyOn(db, 'noteLoaded').mockRejectedValue(new Error('disk full'));
  await openRoll();
  await load(backupOf(named('Thora')));
  await loaded('1 character loaded.');
  expect(note).toHaveBeenCalled();
  expect(await storedNames()).toEqual(['Thora']);
  expect(screen.queryByRole('alert')).toBeNull();
});

test.each(['a new item', 'a newer load of one in the file'])('%s loaded while the backup is posted still counts', async (what) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-05-01T00:00:00.000Z');
  sending();
  await backedUp('2026-04-01T00:00:00.000Z');
  const thora = named('Thora');
  await openRoll(thora);
  await db.noteLoaded([thora.id]);
  const other = what === 'a new item' ? named('Dain') : thora;
  const real = db.loadAll;
  vi.spyOn(db, 'loadAll').mockImplementationOnce(async () => {
    const read = await real();
    vi.setSystemTime('2026-05-01T00:00:01.000Z');
    await db.save(other);
    await db.noteLoaded([other.id]);
    return read;
  });
  await postAll();
  await screen.findByText(CHECK);
  window.dispatchEvent(new Event('focus'));
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
  expect((await db.readMeta()).loadedSince).toEqual([other.id]);
});

const withPictures = (characters: Character[], ...pictures: [string, Picture][]) =>
  makeBackup({ characters, homebrew: [], monsters: [], pictures: new Map(pictures) }, new Date(), 'all').text;
const picturesHere = async () => new Map(await db.readPictures());
const PICTURES_UNREAD = "Your pictures couldn't be read just now, so they are not in the file you just posted.";
const PICTURES_NOT_LOADED = "The pictures in this file couldn't be loaded.";
const noPictures = () => vi.spyOn(db, 'readPictures').mockRejectedValue(new Error('broken'));
/** As with a full disk: characters fit, pictures don't. */
function noRoomForPictures() {
  const real = db.saveAll;
  return vi.spyOn(db, 'saveAll').mockImplementation((records) =>
    records.pictures?.size ? Promise.reject(new Error('disk full')) : real(records));
}

test('a copy of everything, then a cleared device, then a restore gives the same characters and pictures', async () => {
  const sent = sending();
  const all = [named('Thora'), named('Wick', '2026-02-01T00:00:00.000Z'), named('Bram', '2026-03-01T00:00:00.000Z')];
  await db.savePicture(all[0]!.id, pictureOf(1));
  await db.savePicture(all[1]!.id, pictureOf(2));
  const { unmount } = await openRoll(...all);
  const before = [await stored(), await picturesHere()];
  await postAll();
  await screen.findByText(CHECK);
  const file = sent.mock.lastCall![1];
  unmount();
  await deleteDB('pathazar');
  reset();
  await openRoll();
  expect([await stored(), await picturesHere()]).toEqual([[], new Map()]);
  await load(file);
  await loaded('3 characters and 2 pictures loaded.');
  expect([await stored(), await picturesHere()]).toEqual(before);
});

test('a character posted alone, from the roll or its sheet, brings its own picture and no other', async () => {
  const sent = sending();
  const [thora, wick] = [named('Thora'), named('Wick')];
  await db.savePicture(thora.id, pictureOf(1));
  await db.savePicture(wick.id, pictureOf(2));
  await openRoll(thora, wick);
  const own = async () => {
    await waitFor(() => expect(sent).toHaveBeenCalled());
    const read = readBackup(sent.mock.lastCall![1]);
    sent.mockClear();
    return read;
  };
  const expected = { ok: true, characters: [thora], homebrew: [], monsters: [], pictures: new Map([[thora.id, pictureOf(1)]]) };
  await choose('Thora', POST_ONE);
  expect(await own()).toEqual(expected);
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await screen.findByLabelText('Name');
  await fireEvent.click(button(POST_ONE));
  expect(await own()).toEqual(expected);
});

test('when the pictures cannot be read, copies are still made, and say so', async () => {
  const sent = sending();
  await openRoll(named('Thora'));
  noPictures();
  await postAll();
  expect((await screen.findByRole('alert')).textContent).toBe(PICTURES_UNREAD);
  expect(await sentFile(sent)).toMatchObject({ characters: ['Thora'] });
  expect(await lastBackup()).toBeNull();
  await fireEvent.click(entry('Thora').getByRole('link', { name: 'Open Thora' }));
  await screen.findByLabelText('Name');
  await fireEvent.click(button(POST_ONE));
  expect((await screen.findByRole('alert')).textContent).toBe(PICTURES_UNREAD);
  expect(await sentFile(sent)).toMatchObject({ characters: ['Thora'] });
});

test('homebrew alone is a full backup even when the pictures cannot be read', async () => {
  sending();
  await db.saveHomebrew(brewed('species', 'Turnipfolk'));
  await openRoll();
  noPictures();
  await postAll();
  await screen.findByText(CHECK);
});

test('a picture changed since the last full backup counts, until the next one', async () => {
  sending();
  await backedUp('2026-04-01T00:00:00.000Z');
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1, LATER));
  await openRoll(thora);
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
  await postAll();
  await waitFor(() => expect(reminder()).toBeNull());
});

test('a duplicate has the picture too', async () => {
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1));
  await openRoll(thora);
  await choose('Thora', 'Duplicate');
  await screen.findByRole('listitem', { name: 'Thora (copy)' });
  const copy = (await stored()).find((c) => c.id !== thora.id)!;
  expect(await picturesHere()).toEqual(new Map([[thora.id, pictureOf(1)], [copy.id, pictureOf(1)]]));
  expect(alerts()).toEqual([]);
});

test.each([['read', noPictures], ['saved', noRoomForPictures]])('a duplicate is made without its picture if that cannot be %s', async (_, trouble) => {
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1));
  await openRoll(thora);
  trouble();
  await choose('Thora', 'Duplicate');
  await screen.findByRole('listitem', { name: 'Thora (copy)' });
  expect((await screen.findByRole('alert')).textContent).toBe("The copy was made, but its picture couldn't be copied.");
  expect(await storedNames()).toEqual(['Thora', 'Thora (copy)']);
});

test('deleting a character deletes its picture', async () => {
  const [thora, wick] = [named('Thora'), named('Wick')];
  await db.savePicture(thora.id, pictureOf(1));
  await db.savePicture(wick.id, pictureOf(2));
  await openRoll(thora, wick);
  await choose('Thora', 'Strike from the register (delete)');
  await fireEvent.click(dialog().getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(entryNames()).toEqual(['Wick']));
  expect([...(await picturesHere()).keys()]).toEqual([wick.id]);
});

test('a picture that is missing here is loaded without asking, and counts for the reminder', async () => {
  await backedUp('2026-04-01T00:00:00.000Z');
  const thora = named('Thora');
  await openRoll(thora);
  await load(withPictures([thora], [thora.id, pictureOf(1)]));
  await loaded('1 picture loaded.');
  expect(await picturesHere()).toEqual(new Map([[thora.id, pictureOf(1)]]));
  expect(await stored()).toEqual([thora]);
  expect((await db.readMeta()).loadedSince).toEqual([thora.id]);
  await waitFor(() => expect(reminder()).toBe(ONE_CHANGE));
});

test.each([
  [ADD_MISSING, 'Nothing in this file was missing here. Nothing was changed.', [1]],
  ['Replace', '1 character and 1 picture loaded.', [2]],
  ['Keep both', '1 character and 1 picture loaded.', [1, 2]],
])('two different pictures of one character are asked about, with their dates; %s', async (answer, said, fills) => {
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1, '2026-03-05T00:00:00.000Z'));
  await openRoll(thora);
  await load(withPictures([thora], [thora.id, pictureOf(2, '2026-02-05T00:00:00.000Z')]));
  await screen.findByRole('dialog');
  const line = dialog().getByRole('listitem').textContent;
  const day = (updatedAt: string) => lastChanged({ updatedAt });
  expect(line).toContain(`Here: last changed ${day('2026-03-05T00:00:00.000Z')}`);
  expect(line).toContain(`In the file: last changed ${day('2026-02-05T00:00:00.000Z')}`);
  await fireEvent.click(dialog().getByRole('button', { name: answer }));
  await loaded(said);
  const here = await picturesHere();
  expect([...here.values()].map(fillOf).sort()).toEqual(fills);
  expect([...here.keys()].sort()).toEqual((await stored()).map((c) => c.id).sort());
});

test.each([['read here', noPictures], ['saved', noRoomForPictures]])('characters are loaded without their pictures if those cannot be %s', async (_, trouble) => {
  const [thora, wick] = [named('Thora'), named('Wick')];
  await db.savePicture(thora.id, pictureOf(1));
  await openRoll(thora);
  const broken = trouble();
  const file = withPictures([wick], [wick.id, pictureOf(2)]);
  await load(file);
  expect((await screen.findByRole('alert')).textContent).toBe(`1 character loaded. ${PICTURES_NOT_LOADED}`);
  expect(await storedNames()).toEqual(['Thora', 'Wick']);
  await load(file);
  await waitFor(() => expect(alerts()).toEqual([`${PICTURES_NOT_LOADED} Nothing was changed.`]));
  broken.mockRestore();
  expect(await picturesHere()).toEqual(new Map([[thora.id, pictureOf(1)]]));
  // Once there is no more trouble, the same file brings them.
  await load(file);
  await loaded('1 picture loaded.');
  expect((await picturesHere()).get(wick.id)).toEqual(pictureOf(2));
});

test('a file without pictures loads as usual when the pictures here cannot be read', async () => {
  await openRoll();
  noPictures();
  await load(backupOf(named('Thora')));
  await loaded('1 character loaded.');
  expect(alerts()).toEqual([]);
});

const pictureIn = (name: string) => entry(name).queryByRole<HTMLImageElement>('img', { name: `${name}'s picture` });
const shadowIn = (name: string) => screen.getByRole('listitem', { name }).querySelector('svg.shadow');
const onBooth = () => [...document.querySelectorAll<HTMLImageElement>('.booth .sheet-pinned img')].map((img) => img.src);

/** Object URLs, which jsdom doesn't have. They can be told apart, and those let go are listed. */
function objectUrls() {
  const [made, gone] = [[] as string[], [] as string[]];
  let n = 0;
  vi.stubGlobal('URL', class extends URL {
    static override createObjectURL = () => (made.push(`blob:${++n}`), `blob:${n}`);
    static override revokeObjectURL = (url: string) => void gone.push(url);
  });
  return { made, gone, held: () => made.filter((url) => !gone.includes(url)) };
}

test('a poster has the picture, or a shadow, and the booth shows the newest six pictures', async () => {
  const urls = objectUrls();
  const all = Array.from({ length: 8 }, (_, i) => named(`N${i}`, `2026-01-0${9 - i}T00:00:00.000Z`));
  for (const [i, c] of all.entries()) if (i !== 1) await db.savePicture(c.id, pictureOf(i));
  const { unmount } = await openRoll(...all);
  await waitFor(() => expect(pictureIn('N0')).not.toBeNull());
  expect(pictureIn('N1')).toBeNull();
  expect(shadowIn('N1')).not.toBeNull();
  expect(shadowIn('N0')).toBeNull();
  expect(onBooth()).toEqual([0, 2, 3, 4, 5, 6].map((i) => pictureIn(`N${i}`)!.src));

  // Coming back changes nothing, so nothing is loaded again.
  const { src } = pictureIn('N0')!;
  window.dispatchEvent(new Event('focus'));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(pictureIn('N0')!.src).toBe(src);
  expect(urls.gone).toEqual([]);

  // A new picture lets go of the one it replaces, and goes first on the booth.
  await db.savePicture(all[7]!.id, pictureOf(70, '2026-06-01T00:00:00.000Z'));
  const before = pictureIn('N7')!.src;
  window.dispatchEvent(new Event('focus'));
  await waitFor(() => expect(pictureIn('N7')!.src).not.toBe(before));
  expect(urls.gone).toEqual([before]);
  expect(onBooth()[0]).toBe(pictureIn('N7')!.src);
  unmount();
  await waitFor(() => expect(urls.held()).toEqual([]));
});

test('a picture that cannot be shown leaves the shadow, on the poster only', async () => {
  objectUrls();
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1));
  await openRoll(thora);
  await waitFor(() => expect(onBooth()).toHaveLength(1));
  await fireEvent.error(pictureIn('Thora')!);
  expect(shadowIn('Thora')).not.toBeNull();
  expect(onBooth()).toEqual([]);
  expect(entry('Thora').getByRole('link', { name: 'Open Thora' })).toBeDefined();
});

test('posters have shadows, and still open, when the pictures cannot be read', async () => {
  noPictures();
  await openRoll(named('Thora'));
  await waitFor(() => expect(shadowIn('Thora')).not.toBeNull());
  expect(alerts()).toEqual([]);
});

test('the box offers to change or take off a picture that is there', async () => {
  objectUrls();
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1));
  await openRoll(thora);
  await waitFor(() => expect(pictureIn('Thora')).not.toBeNull());
  await openMenu('Thora');
  expect(dialog().getAllByRole('button').map((b) => b.textContent)).toEqual([
    'Change the picture', 'Take the picture off', 'Duplicate', 'Post a copy (backup)', 'Strike from the register (delete)', 'Close',
  ]);
  await fireEvent.click(dialog().getByRole('button', { name: 'Take the picture off' }));
  await waitFor(() => expect(shadowIn('Thora')).not.toBeNull());
  expect(await picturesHere()).toEqual(new Map());
  expect(await stored()).toEqual([thora]);
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a picture that cannot be taken off stays, and he is told', async () => {
  objectUrls();
  const thora = named('Thora');
  await db.savePicture(thora.id, pictureOf(1));
  await openRoll(thora);
  await waitFor(() => expect(pictureIn('Thora')).not.toBeNull());
  vi.spyOn(db, 'removePicture').mockRejectedValue(new Error('broken'));
  await choose('Thora', 'Take the picture off');
  expect((await screen.findByRole('alert')).textContent).toBe("The picture couldn't be taken off. Nothing was changed.");
  expect(pictureIn('Thora')).not.toBeNull();
});

/** Picks a file for this character and pins it up. jsdom has no canvas, so the picture is ready made. */
async function pinUp(name: string, fill: number) {
  vi.spyOn(shrinking, 'openImage').mockResolvedValue({ width: 600, height: 750, close() {} } as ImageBitmap);
  vi.spyOn(shrinking, 'shrink').mockResolvedValue(pictureOf(fill));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  await choose(name, 'Add a picture');
  await fireEvent.change(screen.getByLabelText('Picture file'), { target: { files: [new File([], 'a.png')] } });
  await fireEvent.click(await findButton('Pin it up'));
}

test('a picture is added from the box, for that character and no other', async () => {
  objectUrls();
  const [thora, wick] = [named('Thora'), named('Wick')];
  await openRoll(thora, wick);
  await pinUp('Wick', 3);
  await waitFor(() => expect(pictureIn('Wick')).not.toBeNull());
  expect(shadowIn('Thora')).not.toBeNull();
  expect(await picturesHere()).toEqual(new Map([[wick.id, pictureOf(3)]]));
  expect(await stored()).toHaveLength(2);
});

test('a picture that cannot be saved changes nothing, and he is told', async () => {
  const thora = named('Thora');
  await openRoll(thora);
  noRoomForPictures();
  vi.spyOn(db, 'savePicture').mockRejectedValue(new Error('disk full'));
  await pinUp('Thora', 3);
  expect((await screen.findByRole('alert')).textContent).toBe("The picture couldn't be saved. Nothing was changed.");
  expect(shadowIn('Thora')).not.toBeNull();
  expect(await stored()).toEqual([thora]);
});

test('a picture for a character that another window has deleted is not kept', async () => {
  const thora = named('Thora');
  await openRoll(thora);
  const raw = await openDB('pathazar');
  await raw.delete('characters', thora.id);
  raw.close();
  await pinUp('Thora', 3);
  expect((await screen.findByRole('alert')).textContent).toBe("Thora isn't here any more. Nothing was changed.");
  expect(await picturesHere()).toEqual(new Map());
});

test('the booth is there while the characters are read, and when they cannot be', async () => {
  let fail!: (error: Error) => void;
  vi.spyOn(db, 'loadAll').mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
  render(<App />);
  const booth = screen.getByRole('img', { name: BOOTH.alt });
  expect(screen.queryByRole('button', { name: SIGN })).toBeNull();
  fail(new Error('broken'));
  await findButton('Try again');
  expect(screen.getByRole('img', { name: BOOTH.alt })).toBe(booth);
});

const storedMonsters = async () => (await db.loadAll()).monsters;
const addMonsters = (...monsters: Monster[]) => db.saveAll({ characters: [], homebrew: [], monsters });
const monsterFile = (monsters: Monster[], ...pictures: [string, Picture][]) =>
  makeBackup({ characters: [], homebrew: [], monsters, pictures: new Map(pictures) }, new Date(), 'all').text;
/** Makes only the monsters impossible to read. */
function breakMonsters() {
  const real = db.loadAll;
  return vi.spyOn(db, 'loadAll').mockImplementation(async () => ({ ...(await real()), monsters: [], monstersFailed: true }));
}

test('monsters go through a copy of everything, a cleared device and a restore with nothing lost', async () => {
  const sent = sending();
  const [puddle, crocodile, lid] = [soggyBottom(), clatterjaw(), misterLid()];
  await addMonsters(puddle, crocodile, lid);
  await db.savePicture(crocodile.id, pictureOf(3));
  const { unmount } = await openRoll(named('Thora'));
  const before = [await stored(), await storedMonsters(), await picturesHere()];
  await postAll();
  await screen.findByText(CHECK);
  const file = sent.mock.lastCall![1];
  unmount();
  await deleteDB('pathazar');
  reset();
  await openRoll();
  expect(await storedMonsters()).toEqual([]);
  await load(file);
  await loaded('1 character, 3 monsters and 1 picture loaded.');
  expect([await stored(), await storedMonsters(), await picturesHere()]).toEqual(before);
});

test('the booth shows only characters, and monsters alone still remind him and can be backed up', async () => {
  const sent = sending();
  await addMonsters(clatterjaw());
  await openRoll();
  expect(entryNames()).toEqual([]);
  expect(document.body.textContent).not.toContain('Clatterjaw');
  await waitFor(() => expect(reminder()).toBe(NEVER));
  await postAll();
  await waitFor(() => expect(sent).toHaveBeenCalled());
  expect(readBackup(sent.mock.lastCall![1])).toMatchObject({ ok: true, characters: [], monsters: [clatterjaw()] });
  await waitFor(() => expect(reminder()).toBeNull());
});

test('says so when a monster cannot be opened, and leaves it alone', async () => {
  await db.loadAll();
  const raw = await openDB('pathazar');
  const newer = { ...clatterjaw(), schemaVersion: 2 };
  await raw.put('meta', newer, `monster:${newer.id}`);
  await openRoll();
  expect(screen.getByText(/1 monster/).textContent).toMatch(/couldn't be opened/);
  await load(monsterFile([clatterjaw()]));
  await loaded('1 monster loaded.');
  expect(await raw.get('meta', `monster:${newer.id}`)).toEqual(newer);
  raw.close();
  expect(await storedMonsters()).toMatchObject([{ name: 'Clatterjaw' }]);
});

test.each([
  ['Replace', ['Fewer teeth.'], '1 monster loaded.'],
  ['Keep both', ['Fewer teeth.', clatterjaw().look], '1 monster loaded.'],
  [ADD_MISSING, [clatterjaw().look], null],
])('a monster that differs is asked about, its name as text; %s', async (answer, looks, said) => {
  const name = '<b>Clatterjaw</b>';
  await addMonsters(clatterjaw({ name }));
  await openRoll();
  await load(monsterFile([clatterjaw({ name, look: 'Fewer teeth.' })]));
  await screen.findByRole('dialog');
  expect(dialog().getByRole('listitem').querySelector('.clash-name')!.textContent).toBe(`Monster: ${name}`);
  expect(screen.getByRole('dialog').textContent).not.toContain('Undead');
  expect(dialog().queryByText(/If homebrew is replaced/)).toBeNull();
  await fireEvent.click(dialog().getByRole('button', { name: answer }));
  if (said) await loaded(said);
  else await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect((await storedMonsters()).map((m) => m.look).sort()).toEqual([...looks].sort());
});

test('a file with monsters is refused while those here cannot be read, as it might write over some', async () => {
  await addMonsters(clatterjaw());
  const broken = breakMonsters();
  await openRoll();
  await load(monsterFile([clatterjaw({ look: 'Fewer teeth.' }), misterLid()]));
  expect((await screen.findByRole('alert')).textContent).toBe(
    "This file has monsters in it, and the monsters already here couldn't be read, so loading it might write over some. Nothing was changed.",
  );
  await load(backupOf(named('Dain')));
  await loaded('1 character loaded.');
  broken.mockRestore();
  expect(await storedMonsters()).toEqual([clatterjaw()]);
});

test('a copy posted when monsters cannot be read has those last read, and says so', async () => {
  const sent = sending();
  await addMonsters(clatterjaw());
  const { unmount } = await openRoll(named('Thora'));
  breakMonsters();
  await postAll();
  expect((await screen.findByRole('alert')).textContent).toBe(
    lastRead('monsters', 'only what was last read, so some may be missing or out of date'),
  );
  expect(readBackup(sent.mock.lastCall![1])).toMatchObject({ monsters: [clatterjaw()] });
  expect(await lastBackup()).toBeNull();
  // None were ever read.
  unmount();
  reset();
  await openRoll();
  await postAll();
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your monsters couldn't be read, so they are not in the file you just posted.",
  );
  expect(await lastBackup()).toBeNull();
});

test('a monster change that could not be saved is in the copy, and Replace wins over it', async () => {
  const sent = sending();
  await addMonsters(clatterjaw());
  await openRoll();
  const save = vi.spyOn(db, 'saveMonster').mockRejectedValue(new Error('disk full'));
  await monsterKeeper.keep(clatterjaw({ name: 'Clatterjaw II' })).catch(() => {});
  await waitFor(() => expect(alerts()).toEqual([NOT_SAVED]));
  save.mockRestore();
  await postAll();
  await waitFor(() => expect(sent).toHaveBeenCalled());
  expect(readBackup(sent.mock.lastCall![1])).toMatchObject({ monsters: [{ name: 'Clatterjaw II' }] });
  await load(monsterFile([clatterjaw()]));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: 'Replace' }));
  await loaded('1 monster loaded.');
  expect((await loadLatest()).monsters).toEqual([clatterjaw()]);
  expect(alerts()).toEqual([]);
});

test('adding what is missing stores a monster change that could not be saved', async () => {
  await addMonsters(clatterjaw());
  await openRoll();
  const save = vi.spyOn(db, 'saveMonster').mockRejectedValue(new Error('disk full'));
  await monsterKeeper.keep(clatterjaw({ name: 'Clatterjaw II' })).catch(() => {});
  save.mockRestore();
  await load(monsterFile([clatterjaw(), misterLid()]));
  await screen.findByRole('dialog');
  await fireEvent.click(dialog().getByRole('button', { name: ADD_MISSING }));
  await loaded('1 monster loaded.');
  expect((await storedMonsters()).map((m) => m.name).sort()).toEqual(['Clatterjaw II', 'Mister Lid']);
});

test('a monster deleted in another window is not put back by a change held here', async () => {
  await addMonsters(clatterjaw(), misterLid());
  await openRoll();
  const save = vi.spyOn(db, 'saveMonster').mockRejectedValue(new Error('disk full'));
  await monsterKeeper.keep(clatterjaw({ name: 'Clatterjaw II' })).catch(() => {});
  save.mockRestore();
  const raw = await openDB('pathazar');
  await raw.delete('meta', `monster:${clatterjaw().id}`);
  raw.close();
  expect((await loadLatest()).monsters).toEqual([misterLid()]);
  await monsterKeeper.saveEverything();
  expect(await storedMonsters()).toEqual([misterLid()]);
});

test('a monster deleted here and brought back saves its changes again', async () => {
  await addMonsters(clatterjaw());
  await openRoll();
  await monsterKeeper.strike(clatterjaw().id);
  expect(await storedMonsters()).toEqual([]);
  await load(monsterFile([clatterjaw()]));
  await loaded('1 monster loaded.');
  await monsterKeeper.keep(clatterjaw({ name: 'Clatterjaw II' }));
  expect(await storedMonsters()).toMatchObject([{ name: 'Clatterjaw II' }]);
});

test('monsters are loaded without their pictures when there is no room for those', async () => {
  await openRoll();
  noRoomForPictures();
  await load(monsterFile([clatterjaw()], [clatterjaw().id, pictureOf(1)]));
  await waitFor(async () => expect(await storedMonsters()).toEqual([clatterjaw()]));
  expect((await screen.findByRole('alert')).textContent).toContain(PICTURES_NOT_LOADED);
  expect(await picturesHere()).toEqual(new Map());
});

test('one monster is posted alone with its picture and its secret, and says what may be missing', async () => {
  const sent = sending();
  await db.savePicture(clatterjaw().id, pictureOf(1));
  await db.savePicture(misterLid().id, pictureOf(2));
  expect(await postMonster(clatterjaw())).toBeNull();
  const [filename, text] = sent.mock.lastCall!;
  expect(filename).toMatch(/^clatterjaw-/);
  expect(readBackup(text)).toEqual({
    ok: true, characters: [], homebrew: [], monsters: [clatterjaw()], pictures: new Map([[clatterjaw().id, pictureOf(1)]]),
  });
  expect(clatterjaw().secret).not.toBe('');
  noPictures();
  expect(await postMonster(clatterjaw(), false)).toBe(
    `${lastRead('monsters', 'Clatterjaw as last read, so it may be out of date')} ${PICTURES_UNREAD}`,
  );
});
