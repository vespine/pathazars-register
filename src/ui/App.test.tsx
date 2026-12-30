import 'fake-indexeddb/auto';
import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter } from '../character/model';
import * as db from '../storage/db';
import { App } from './App';
import { BOOTH } from './home/booth';
import { reset, saveEverything } from './unsaved';

beforeEach(async () => {
  reset();
  location.hash = '';
  for (const { id } of (await db.loadAll()).characters) await db.remove(id);
});
afterEach(() => void vi.restoreAllMocks());

const nameField = () => screen.findByLabelText<HTMLInputElement>('Name');

/** Puts one character on the device and the app on its sheet. */
async function onSheet(): Promise<string> {
  const c = newCharacter();
  await db.save(c);
  location.hash = `#/c/${c.id}`;
  return c.id;
}

test('opens on the register, under its full title, at the roll', async () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: "Pathazar's Register of Adventurers" })).toBeDefined();
  expect(screen.getByRole('img', { name: BOOTH.alt })).toBeDefined();
  expect(screen.getByText('Sign clearly. Mind the damp.')).toBeDefined();
  expect(await screen.findByRole('heading', { name: 'The roll' })).toBeDefined();
  // The other screens have the plain header.
  expect(screen.queryByText('Kept by Pathazar the Unpostponed, Frog of the Post')).toBeNull();
  location.hash = '#/about';
  expect(await screen.findByText('Kept by Pathazar the Unpostponed, Frog of the Post')).toBeDefined();
  expect(screen.getByRole('heading', { name: "Pathazar's Register of Adventurers" })).toBeDefined();
});

test('a change is there after reopening', async () => {
  await onSheet();
  const { unmount } = render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  unmount();
  render(<App />);
  expect((await nameField()).value).toBe('Thora');
});

test('the roll shows a change made just before leaving the sheet', async () => {
  await onSheet();
  render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  location.hash = '#/';
  expect(await screen.findByRole('heading', { level: 3, name: 'Thora' })).toBeDefined();
});

test('says plainly when saving fails', async () => {
  await onSheet();
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('Not saved. Keep the app open and post a copy (backup) now.');
});

test('saving everything stores a change that was only just typed', async () => {
  await onSheet();
  render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  await saveEverything();
  expect((await db.loadAll()).characters[0]!.name).toBe('Thora');
});

test('saving everything reports a failure, and tries again from any screen', async () => {
  await onSheet();
  const save = vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  await expect(saveEverything()).rejects.toThrow('disk full');
  location.hash = '#/about';
  await screen.findByRole('heading', { name: /About/ });
  await expect(saveEverything()).rejects.toThrow('disk full');
  save.mockRestore();
  await saveEverything();
  expect((await db.loadAll()).characters[0]!.name).toBe('Thora');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('says plainly when a sheet cannot be loaded, and tries again', async () => {
  await onSheet();
  vi.spyOn(db, 'loadAll').mockRejectedValueOnce(new Error('broken'));
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your characters couldn't be opened. Nothing has been deleted.",
  );
  await fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await nameField()).toBeDefined();
});

test('the focus moves to the heading of each new screen, but stays put when the app opens', async () => {
  await db.save({ ...newCharacter(), name: 'Thora' });
  // Leaves the test before with no change of address still to be reported.
  await new Promise((resolve) => setTimeout(resolve, 20));
  render(<App />);
  await screen.findByRole('heading', { name: 'The roll' });
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(document.activeElement).toBe(document.body);

  const arriveAt = async (hash: string, heading: string) => {
    location.hash = hash;
    const title = await screen.findByRole('heading', { name: heading });
    await waitFor(() => expect(document.activeElement).toBe(title));
  };
  await arriveAt('#/about', 'About this register');
  await arriveAt(`#/c/${(await db.loadAll()).characters[0]!.id}`, 'Character sheet: Thora');
  await arriveAt('#/c/nobody', "That character isn't here.");
  await arriveAt('#/', 'The roll');
});
