import 'fake-indexeddb/auto';
import { fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter } from '../character/model';
import * as db from '../storage/db';
import { App } from './App';

beforeEach(async () => {
  for (const { id } of (await db.loadAll()).characters) await db.remove(id);
});
afterEach(() => void vi.restoreAllMocks());

const nameField = () => screen.findByLabelText<HTMLInputElement>('Name');

test('opens on the register, under its full title', async () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: "Pathazar's Register of Adventurers" })).toBeDefined();
  expect(screen.getByText('Kept by Pathazar the Unpostponed, Frog of the Post')).toBeDefined();
  expect(screen.getByText('Sign clearly. Mind the damp.')).toBeDefined();
  expect((await nameField()).value).toBe('');
});

test('opens the newest saved character', async () => {
  const at = (name: string, updatedAt: string) => ({ ...newCharacter(), name, updatedAt });
  await db.saveMany([at('Old', '2026-01-01T00:00:00.000Z'), at('New', '2026-02-01T00:00:00.000Z')]);
  render(<App />);
  expect((await nameField()).value).toBe('New');
});

test('a change is there after reopening', async () => {
  const { unmount } = render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  unmount();
  render(<App />);
  expect((await nameField()).value).toBe('Thora');
});

test('says plainly when saving fails', async () => {
  vi.spyOn(db, 'save').mockRejectedValue(new Error('disk full'));
  render(<App />);
  await fireEvent.input(await nameField(), { target: { value: 'Thora' } });
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('Not saved. Keep the app open and post a copy (backup) now.');
});

test('says plainly when characters cannot be loaded', async () => {
  vi.spyOn(db, 'loadAll').mockRejectedValue(new Error('broken'));
  render(<App />);
  expect((await screen.findByRole('alert')).textContent).toBe(
    "Your characters couldn't be opened. Nothing has been deleted. Close the app and open it again.",
  );
});
