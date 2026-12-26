import { act, renderHook } from '@testing-library/preact';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { newCharacter, type Character } from '../character/model';
import { useAutosave } from './useAutosave';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const first = newCharacter();
const named = (name: string): Character => ({ ...first, name });
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

function start(saveFn: (c: Character) => Promise<void>) {
  const hook = renderHook(({ c }) => useAutosave(c, saveFn), { initialProps: { c: first } });
  return { ...hook, change: (c: Character) => hook.rerender({ c }) };
}

/** A save function whose calls are finished by hand. */
function slowSave() {
  const calls: { c: Character; done(): void; fail(): void }[] = [];
  const saveFn = (c: Character) =>
    new Promise<void>((resolve, reject) => {
      calls.push({ c, done: resolve, fail: () => reject(new Error('disk full')) });
    });
  return { calls, saveFn };
}

test('does not save an unchanged character', async () => {
  const saveFn = vi.fn(async () => {});
  const { result, unmount } = start(saveFn);
  await wait(1000);
  await result.current.flush();
  window.dispatchEvent(new Event('pagehide'));
  unmount();
  expect(saveFn).not.toHaveBeenCalled();
  expect(result.current.status).toBe('saved');
});

test('saves 300 ms after the last change', async () => {
  const saveFn = vi.fn(async (_: Character) => {});
  const { result, change } = start(saveFn);
  change(named('T'));
  await wait(299);
  change(named('Th'));
  await wait(299);
  expect(saveFn).not.toHaveBeenCalled();
  expect(result.current.status).toBe('saving');
  await wait(1);
  expect(saveFn.mock.calls.map(([c]) => c.name)).toEqual(['Th']);
  expect(result.current.status).toBe('saved');
});

test('saves at once when the page is hidden, and only once', async () => {
  const saveFn = vi.fn(async () => {});
  const { change } = start(saveFn);
  change(named('Thora'));
  document.dispatchEvent(new Event('visibilitychange'));
  expect(saveFn).not.toHaveBeenCalled(); // still visible
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  expect(saveFn).toHaveBeenCalledTimes(1);
  await wait(1000);
  expect(saveFn).toHaveBeenCalledTimes(1);
});

test('saves at once on pagehide', () => {
  const saveFn = vi.fn(async () => {});
  const { change } = start(saveFn);
  change(named('Thora'));
  window.dispatchEvent(new Event('pagehide'));
  expect(saveFn).toHaveBeenCalledWith(named('Thora'));
});

test('saves pending changes when unmounted', () => {
  const saveFn = vi.fn(async () => {});
  const { change, unmount } = start(saveFn);
  change(named('Thora'));
  unmount();
  expect(saveFn).toHaveBeenCalledWith(named('Thora'));
});

test('a slow older save never lands after a newer one', async () => {
  const { calls, saveFn } = slowSave();
  const { result, change } = start(saveFn);
  change(named('old'));
  await wait(300);
  change(named('new'));
  await wait(300);
  expect(calls.map(({ c }) => c.name)).toEqual(['old']);

  calls[0].done();
  await wait(0);
  expect(calls.map(({ c }) => c.name)).toEqual(['old', 'new']);
  expect(result.current.status).toBe('saving');

  calls[1].done();
  await wait(0);
  expect(result.current.status).toBe('saved');
});

test.each(['pagehide', 'unmount'])('on %s the newest version is sent at once, after a save still running', async (how) => {
  const { calls, saveFn } = slowSave();
  const { change, unmount } = start(saveFn);
  change(named('old'));
  await wait(300);
  change(named('new'));
  if (how === 'unmount') unmount();
  else window.dispatchEvent(new Event('pagehide'));
  expect(calls.map(({ c }) => c.name)).toEqual(['old', 'new']);
});

test('overlapping saves: only the newest decides the status', async () => {
  const { calls, saveFn } = slowSave();
  const { result, change } = start(saveFn);
  const hide = () => window.dispatchEvent(new Event('pagehide'));
  change(named('old'));
  hide();
  change(named('new'));
  hide();
  hide(); // already being saved
  expect(calls).toHaveLength(2);

  calls[1].done();
  await wait(0);
  expect(result.current.status).toBe('saved');
  calls[0].fail();
  await wait(1000);
  expect(result.current.status).toBe('saved');
  expect(calls).toHaveLength(2);

  change(named('newer'));
  hide();
  change(named('newest'));
  hide();
  calls[3].fail();
  await wait(0);
  calls[2].done();
  await wait(0);
  expect(result.current.status).toBe('failed');
  void result.current.flush();
  expect(calls[4].c.name).toBe('newest');
  calls[4].done();
  await wait(0);
  expect(result.current.status).toBe('saved');
});

test('flush resolves only once the latest version is stored', async () => {
  const { calls, saveFn } = slowSave();
  const { result, change } = start(saveFn);
  change(named('old'));
  await wait(300);
  change(named('new'));
  let flushed = false;
  void result.current.flush().then(() => (flushed = true));
  calls[0].done();
  await wait(0);
  expect(flushed).toBe(false);
  calls[1].done();
  await wait(0);
  expect(flushed).toBe(true);
  expect(calls).toHaveLength(2);
});

test('a failed save says so until a later one works', async () => {
  const { calls, saveFn } = slowSave();
  const { result, change } = start(saveFn);
  change(named('a'));
  await wait(300);
  calls[0].fail();
  await wait(0);
  expect(result.current.status).toBe('failed');

  change(named('ab'));
  await wait(300);
  expect(calls[1].c.name).toBe('ab');
  expect(result.current.status).toBe('failed');
  calls[1].done();
  await wait(0);
  expect(result.current.status).toBe('saved');
});

test('flush rejects when saving fails, and the next flush tries again', async () => {
  const saveFn = vi.fn(async () => {});
  saveFn.mockRejectedValueOnce(new Error('disk full'));
  const { result, change } = start(saveFn);
  change(named('Thora'));
  await act(() => expect(result.current.flush()).rejects.toThrow('disk full'));
  expect(result.current.status).toBe('failed');
  await act(() => result.current.flush());
  expect(saveFn).toHaveBeenCalledTimes(2);
  expect(result.current.status).toBe('saved');
});
