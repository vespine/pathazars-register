import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { openDB } from 'idb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readBackup } from '../../character/backup';
import type { Monster } from '../../monsters/model';
import * as db from '../../storage/db';
import { clatterjaw, misterLid, soggyBottom } from '../../test/monsters';
import { pictureOf } from '../../test/pictures';
import { choose, openMenu } from '../../test/roll';
import { App } from '../App';
import * as download from '../download';
import * as shrinking from '../pictures/shrink';
import { SECRET_INSIDE } from '../postCopy';
import { monsterKeeper, reset } from '../unsaved';

const inMeta = async (act: (raw: Awaited<ReturnType<typeof openDB>>) => Promise<unknown>) => {
  const raw = await openDB('pathazar');
  await act(raw);
  raw.close();
};

beforeEach(async () => {
  reset();
  location.hash = '';
  await db.loadAll(); // creates the store
  await inMeta((raw) => Promise.all([raw.clear('characters'), raw.clear('homebrew'), raw.clear('meta')]));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const LIST = 'List a new monster';
const EVERYONE = 'For everyone';
const DM = 'For the Dungeon Master';
const POST = 'Post a copy (backup)';
const EMPTY = 'Nothing in stock. Phineas blames the weather.';
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name });
const entries = () => screen.queryAllByRole('listitem').map((li) => within(li).getByRole('heading').textContent);
const dialog = () => within(screen.getByRole('dialog'));
const stock = (...monsters: Monster[]) => db.saveAll({ characters: [], homebrew: [], monsters });
const stored = async () => (await db.loadAll()).monsters;

async function openCatalogue(...monsters: Monster[]) {
  await stock(...monsters);
  location.hash = '#/monsters';
  const view = render(<App />);
  await screen.findByRole('button', { name: LIST });
  return view;
}
async function openPage(m: Monster) {
  await stock(m);
  location.hash = `#/m/${m.id}`;
  const view = render(<App />);
  await screen.findByRole('heading', { name: m.name });
  return view;
}

/** Every word of the secret, and every number and word that only the Dungeon Master should see. */
const HIDDEN = clatterjaw({
  secret: { truth: 'xtruthx', tell: 'xtellx', wants: 'xwantsx' },
  senses: 'xsensesx', languages: 'xlanguagesx',
  traits: [{ id: 'xtraitidx', name: 'xtraitx', text: 'xtraittextx' }],
  actions: [{ id: 'xactionidx', name: 'xactionx', text: 'xactiontextx' }],
});
const page = () => document.documentElement.outerHTML + document.title;
function expectNothingSecret() {
  expect(page()).not.toMatch(/x\w+x"|x(truth|tell|wants|senses|languages|trait|action)\w*x/);
  const words = document.body.textContent!;
  expect(words).not.toMatch(/\d/);
  expect(words).not.toMatch(/\bCR\b|Armor|Hit Points|Speed|Secret:|Perception/);
  // Nor any number for a screen reader.
  for (const el of document.querySelectorAll('[aria-label], [alt], [title]')) {
    for (const name of ['aria-label', 'alt', 'title']) expect(el.getAttribute(name) ?? '').not.toMatch(/\d/);
  }
}

test('the sign on the home page opens the catalogue, which says where he is and links back', async () => {
  render(<App />);
  const sign = await screen.findByRole('link', { name: /Phineas's Monster Catalogue/ });
  expect(sign.textContent).toBe("Psst. Phineas's Monster Catalogue. Ask quietly.");
  await fireEvent.click(sign);
  const heading = await screen.findByRole('heading', { level: 2, name: "Phineas's Monster Catalogue" });
  expect(document.activeElement).toBe(heading);
  expect(screen.getByText("Slightly used. No refunds. Pathazar needn't know.")).toBeTruthy();
  expect(screen.getByRole('img', { name: /Phineas/ })).toBeTruthy();
  await screen.findByText(EMPTY);
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the roll' }));
  await screen.findByRole('button', { name: /^Sign the register/ });
});

test('each monster has a page with its name, size and danger in words, newest first', async () => {
  await openCatalogue(soggyBottom(), clatterjaw({ updatedAt: '2026-02-01T00:00:00.000Z' }), misterLid({ name: ' ', updatedAt: '2025-01-01T00:00:00.000Z' }));
  expect(entries()).toEqual(['Clatterjaw', 'Soggy Bottom', 'Unnamed monster']);
  const first = screen.getByRole('listitem', { name: 'Clatterjaw' });
  expect(within(first).getByText('Large monster')).toBeTruthy();
  expect(within(first).getByText('Bring everyone you know')).toBeTruthy();
  expect(screen.queryByText(EMPTY)).toBeNull();
  await fireEvent.click(within(first).getByRole('link', { name: 'Open Clatterjaw' }));
  await screen.findByRole('group', { name: 'Side of the page' });
  expect(location.hash).toBe('#/m/mon-clatter');
});

test('what type it is, which may be its secret, is said only to the Dungeon Master', async () => {
  const said = () => page() + screen.queryAllByRole('listitem').map((li) => li.textContent).join();
  await openCatalogue(misterLid());
  expect(said()).not.toMatch(/construct/i);
  await openMenu('Mister Lid');
  expect(said()).not.toMatch(/construct/i);
  await fireEvent.click(dialog().getByRole('button', { name: 'Close' }));
  await fireEvent.click(screen.getByRole('link', { name: 'Open Mister Lid' }));
  await screen.findByRole('button', { name: DM });
  expect(said()).not.toMatch(/construct/i);
  await fireEvent.click(button(DM));
  expect(said()).toContain('Medium Construct');
});

test('nothing of the secret or the numbers is in the catalogue, whatever is open over it', async () => {
  await openCatalogue(HIDDEN);
  expectNothingSecret();
  await openMenu('Clatterjaw');
  expect(page()).not.toMatch(/x(truth|tell|wants|senses|languages|trait|action)\w*x/);
});

test('the side for everyone has nothing of the secret or the numbers, also straight after the other side', async () => {
  const { unmount } = await openPage(HIDDEN);
  expect(button(EVERYONE).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getAllByText('All teeth and no lunch.').length).toBeGreaterThan(0);
  expect(screen.getAllByText(/One careful owner\./).length).toBeGreaterThan(0);
  expectNothingSecret();

  await fireEvent.click(button(DM));
  expect(button(DM).getAttribute('aria-pressed')).toBe('true');
  for (const word of ['xtruthx', 'xtellx', 'xwantsx', 'xsensesx', 'xlanguagesx', 'xtraittextx', 'xactiontextx']) expect(page()).toContain(word);

  await fireEvent.click(button(EVERYONE));
  expectNothingSecret();

  // Nor is the side remembered, by the address or the device.
  await fireEvent.click(button(DM));
  unmount();
  const again = render(<App />);
  await screen.findByRole('button', { name: DM });
  expectNothingSecret();
  await fireEvent.click(button(DM));
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the catalogue' }));
  await fireEvent.click(await screen.findByRole('link', { name: 'Open Clatterjaw' }));
  await screen.findByRole('button', { name: DM });
  expectNothingSecret();
  again.unmount();
});

test('a version from another window opens on the side for everyone', async () => {
  await openPage(HIDDEN);
  await fireEvent.click(button(DM));
  await stock({ ...HIDDEN, look: 'Fewer teeth.', updatedAt: '2026-03-01T00:00:00.000Z' });
  window.dispatchEvent(new Event('focus'));
  await screen.findAllByText('Fewer teeth.');
  expectNothingSecret();
});

test('the side for the Dungeon Master has the secret first, then the rules', async () => {
  const { container } = await openPage(clatterjaw());
  await fireEvent.click(button(DM));
  const text = container.querySelector('.stat-block')!.textContent!;
  const order = ['Clatterjaw', 'It is held together by string.', 'AC', 'Str', 'Skills', 'Traits', 'Multiattack', 'Bonus Actions', 'Reactions'];
  const places = order.map((words) => text.indexOf(words));
  expect(places).not.toContain(-1);
  expect([...places].sort((a, b) => a - b)).toEqual(places);
});

test('his words are shown as text', async () => {
  const html = '<img src=x onerror=alert(1)>';
  const { container } = await openPage(clatterjaw({
    name: html, look: html, pitch: html, secret: { truth: html, tell: html, wants: html },
    traits: [{ id: 't', name: html, text: html }],
  }));
  expect(container.querySelector('[onerror]')).toBeNull();
  await fireEvent.click(button(DM));
  expect(container.querySelector('[onerror]')).toBeNull();
  expect(screen.getAllByText(html).length).toBeGreaterThan(3);
});

test('an almost empty monster has a page that reads well on both sides', async () => {
  const { container } = await openPage(soggyBottom());
  expect(container.querySelector('.pitch')).toBeNull();
  await fireEvent.click(button(DM));
  expect(container.querySelector('.secret')!.textContent).toBe('No secrets. How dull. How honest.');
  expect(container.querySelector('.stat-block')!.textContent).not.toMatch(/undefined|null|NaN|Traits|Actions/);
});

test('its picture is on its poster and its page, and a shadow is there without one', async () => {
  await db.savePicture('mon-clatter', pictureOf(1));
  await openCatalogue(clatterjaw(), soggyBottom());
  await screen.findByRole('img', { name: "Clatterjaw's picture" });
  expect(screen.getByRole('listitem', { name: 'Soggy Bottom' }).querySelector('.shadow')).toBeTruthy();
  await fireEvent.click(screen.getByRole('link', { name: 'Open Clatterjaw' }));
  await screen.findByRole('button', { name: DM });
  await waitFor(() => expect(screen.getAllByRole('img', { name: "Clatterjaw's picture" })).toHaveLength(1));
  expect(document.querySelectorAll('.print-sheet img')).toHaveLength(1);
});

test('a page whose picture cannot be read has a shadow', async () => {
  vi.spyOn(db, 'readPictures').mockRejectedValue(new Error('broken'));
  const { container } = await openPage(clatterjaw());
  await waitFor(() => expect(container.querySelector('.shadow')).toBeTruthy());
});

test('either side prints on its own, under a name that says which it is', async () => {
  const { container } = await openPage(clatterjaw());
  const paper = () => container.querySelectorAll('.print-sheet');
  const title = () => {
    window.dispatchEvent(new Event('beforeprint'));
    const now = document.title;
    window.dispatchEvent(new Event('afterprint'));
    return now;
  };
  expect(paper()).toHaveLength(1);
  expect(paper()[0]!.textContent).toContain('All teeth and no lunch.');
  expect(paper()[0]!.textContent).not.toMatch(/\d/);
  expect(title()).toBe('Clatterjaw');
  await fireEvent.click(button(DM));
  expect(paper()).toHaveLength(1);
  expect(paper()[0]!.textContent).toContain('It is held together by string.');
  expect(title()).toBe('Clatterjaw (for the Dungeon Master)');
  expect(screen.getByText(/To be able to load a monster again/)).toBeTruthy();
});

test('a new monster is saved, and opens where it is made', async () => {
  await openCatalogue();
  await fireEvent.click(button(LIST));
  await waitFor(() => expect(location.hash).toMatch(/^#\/m\/mon-[\w-]+\/edit$/));
  const [made] = await stored();
  expect(location.hash).toBe(`#/m/${made!.id}/edit`);
  const heading = await screen.findByRole('heading', { level: 2, name: 'Step 1 of 6: What is it?' });
  expect(document.activeElement).toBe(heading);
  await fireEvent.click(screen.getByRole('link', { name: 'See its page' }));
  await fireEvent.click(await screen.findByRole('link', { name: 'Change it' }));
  await screen.findByRole('heading', { name: 'Step 1 of 6: What is it?' });
});

test('one that cannot be saved is still on the board, with the warning', async () => {
  await openCatalogue();
  vi.spyOn(db, 'saveMonster').mockRejectedValue(new Error('disk full'));
  await fireEvent.click(button(LIST));
  await screen.findByRole('heading', { name: 'Step 1 of 6: What is it?' });
  await waitFor(() => expect(screen.getAllByText(/^Not saved\./)).toHaveLength(1));
  await fireEvent.click(screen.getByRole('link', { name: 'See its page' }));
  await screen.findByRole('button', { name: DM });
  expect(screen.getAllByText(/^Not saved\./)).toHaveLength(1);
  location.hash = '#/monsters';
  await screen.findByRole('listitem', { name: 'Unnamed monster' });
  expect(screen.getAllByText(/^Not saved\./)).toHaveLength(1);
});

test('duplicate makes a second one with its picture, and puts the focus on it', async () => {
  await db.savePicture('mon-clatter', pictureOf(1));
  await openCatalogue(clatterjaw());
  await choose('Clatterjaw', 'Duplicate');
  const link = await screen.findByRole('link', { name: 'Open Clatterjaw (copy)' });
  await waitFor(() => expect(document.activeElement).toBe(link));
  const [copy] = await stored();
  expect(copy).toMatchObject({ name: 'Clatterjaw (copy)', secret: clatterjaw().secret, actions: clatterjaw().actions });
  expect(new Map(await db.readPictures())).toEqual(new Map([['mon-clatter', pictureOf(1)], [copy!.id, pictureOf(1)]]));
});

test('delete asks first, takes its picture with it, and puts the focus on the next, or on the empty page', async () => {
  await db.savePicture('mon-clatter', pictureOf(1));
  await openCatalogue(clatterjaw({ updatedAt: '2026-02-01T00:00:00.000Z' }), soggyBottom());
  const strike = async (name: string, answer: string) => {
    await choose(name, 'Take it out of the catalogue (delete)');
    expect(screen.getByRole('dialog', { name: `Delete ${name}? This can't be undone unless you have a backup.` })).toBeTruthy();
    await fireEvent.click(dialog().getByRole('button', { name: answer }));
  };
  await strike('Clatterjaw', 'Cancel');
  expect(await stored()).toHaveLength(2);
  await strike('Clatterjaw', 'Delete');
  await waitFor(() => expect(entries()).toEqual(['Soggy Bottom']));
  expect((await db.readPictures()).size).toBe(0);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Open Soggy Bottom' })));
  await strike('Soggy Bottom', 'Delete');
  await screen.findByText(EMPTY);
  await waitFor(() => expect(document.activeElement).toBe(button(LIST)));
});

test('a picture is pinned up and taken off from the box', async () => {
  vi.spyOn(shrinking, 'openImage').mockResolvedValue({ width: 60, height: 75, close() {} } as ImageBitmap);
  vi.spyOn(shrinking, 'shrink').mockResolvedValue(pictureOf(3));
  await openCatalogue(misterLid());
  await choose('Mister Lid', 'Add a picture');
  await fireEvent.change(screen.getByLabelText('Picture file'), { target: { files: [new File([], 'lid.png')] } });
  await fireEvent.click(await screen.findByRole('button', { name: 'Pin it up' }));
  await screen.findByRole('img', { name: "Mister Lid's picture" });
  expect((await db.readPictures()).get('mon-lid')).toEqual(pictureOf(3));
  await choose('Mister Lid', 'Take the picture off');
  await waitFor(() => expect(screen.queryByRole('img', { name: "Mister Lid's picture" })).toBeNull());
  expect(await stored()).toEqual([misterLid()]);
});

test('wherever one is posted alone, he is told first that the secret is in it', async () => {
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await openCatalogue(misterLid(), soggyBottom());
  await openMenu('Mister Lid');
  const inBox = dialog().getByRole('button', { name: POST });
  expect(document.getElementById(inBox.getAttribute('aria-describedby')!)!.textContent).toBe(SECRET_INSIDE);
  await fireEvent.click(inBox);
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
  expect(readBackup(sent.mock.lastCall![1])).toMatchObject({ ok: true, monsters: [misterLid()] });

  await fireEvent.click(screen.getByRole('link', { name: 'Open Mister Lid' }));
  const onPage = await screen.findByRole('button', { name: POST });
  expect(document.getElementById(onPage.getAttribute('aria-describedby')!)!.textContent).toBe(SECRET_INSIDE);
  await fireEvent.click(onPage);
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(2));
  expect(readBackup(sent.mock.lastCall![1])).toMatchObject({ ok: true, monsters: [misterLid()] });
});

test('what he is told before posting one gives away nothing, and is under its button', async () => {
  expect(SECRET_INSIDE).toBe('The copy has both sides in it, so it is for a Dungeon Master.');
  // Said for every monster, with a secret or without.
  await openPage(soggyBottom());
  expect(screen.getByText(SECRET_INSIDE).parentElement).toBe(button(POST).parentElement);
  expect(document.body.textContent).not.toMatch(/secret/i);
});

test('the catalogue says where monsters are kept, and what a backup of everything holds', async () => {
  await openCatalogue();
  expect(document.querySelector('.kept-here')!.textContent).toBe(
    'Monsters, characters and homebrew are kept only on this device. “Post a copy of everything (backup)”, below the roll, takes them all.',
  );
});

test('a posted monster that could not be read just now may be out of date, and he is told', async () => {
  vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  await openCatalogue(misterLid());
  const real = db.loadAll;
  vi.spyOn(db, 'loadAll').mockImplementation(async () => ({ ...(await real()), monsters: [], monstersFailed: true }));
  await choose('Mister Lid', POST);
  await waitFor(() => expect(screen.getAllByRole('alert').at(-1)!.textContent).toMatch(/Mister Lid as last read, so it may be out of date/));
  // It is still on the board, which says that something is wrong.
  expect(entries()).toEqual(['Mister Lid']);
  expect(screen.getAllByRole('alert')[0]!.textContent).toBe("Your monsters couldn't be opened. Nothing has been deleted.");
});

test('one that cannot be opened is reported, and the others are there', async () => {
  await inMeta((raw) => raw.put('meta', { ...misterLid(), schemaVersion: 2 }, 'monster:mon-lid'));
  await openCatalogue(clatterjaw());
  expect(entries()).toEqual(['Clatterjaw']);
  expect(screen.getByText(/^1 monster couldn't be opened\. It has not been deleted\. Updating the app may help\./)).toBeTruthy();
  location.hash = '#/m/mon-lid';
  await screen.findByText("Your monsters couldn't be opened. Nothing has been deleted.");
});

test('with only one that cannot be opened, it does not say that there is nothing', async () => {
  await inMeta((raw) => raw.put('meta', { ...misterLid(), schemaVersion: 2 }, 'monster:mon-lid'));
  await openCatalogue();
  expect(screen.queryByText(EMPTY)).toBeNull();
});

test('a failed load is not an empty catalogue, and can be tried again', async () => {
  await stock(clatterjaw());
  const loadAll = vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  location.hash = '#/monsters';
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toBe("Your monsters couldn't be opened. Nothing has been deleted.");
  expect(screen.queryByText(EMPTY)).toBeNull();
  loadAll.mockRestore();
  await fireEvent.click(button('Try again'));
  await screen.findByRole('listitem', { name: 'Clatterjaw' });
});

test('one that is only in memory can be opened and posted when nothing can be loaded', async () => {
  await db.loadAll();
  vi.spyOn(db, 'saveMonster').mockRejectedValue(new Error('disk full'));
  await monsterKeeper.keep(clatterjaw()).catch(() => {});
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  const sent = vi.spyOn(download, 'downloadText').mockImplementation(() => {});
  location.hash = '#/monsters';
  render(<App />);
  await screen.findByRole('listitem', { name: 'Clatterjaw' });
  await choose('Clatterjaw', POST);
  await waitFor(() => expect(sent).toHaveBeenCalled());
  await fireEvent.click(screen.getByRole('link', { name: 'Open Clatterjaw' }));
  await screen.findByRole('button', { name: DM });
});

test('one that is not there says so and links to the catalogue', async () => {
  location.hash = '#/m/mon-nobody';
  render(<App />);
  await screen.findByRole('heading', { name: "That monster isn't here." });
  await fireEvent.click(screen.getByRole('link', { name: 'Back to the catalogue' }));
  await screen.findByRole('button', { name: LIST });
});
