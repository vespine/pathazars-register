// Whether the homebrew forms show hints. It belongs to this device, and isn't in backups.

import { useLayoutEffect, useState } from 'preact/hooks';
import { readHintsOff, writeHintsOff } from '../storage/db';

/** null until it has been read. */
let hints: boolean | null = null;
let reading = false;
const listeners = new Set<() => void>();

function set(on: boolean): void {
  hints = on;
  listeners.forEach((listener) => listener());
}

/** Reads it once, as the app starts. On if it can't be read. */
export function readHints(): void {
  if (hints !== null || reading) return;
  reading = true;
  readHintsOff()
    .catch(() => false)
    .then((off) => {
      reading = false;
      if (hints === null) set(!off);
    });
}

function useSetting(): boolean | null {
  const [now, setNow] = useState(hints);
  // A layout effect, so that there is no gap in which a change goes unnoticed.
  useLayoutEffect(() => {
    const listener = () => setNow(hints);
    listeners.add(listener);
    listener();
    return () => void listeners.delete(listener);
  }, []);
  return now;
}

/** On, unless he has turned them off. */
export function useHints(): [on: boolean, setOn: (on: boolean) => void] {
  return [useSetting() ?? true, turn];
}

/** Whether it has been read. A form waits for this, so that hints never come and go as it opens. */
export const useHintsKnown = (): boolean => useSetting() !== null;

function turn(on: boolean): void {
  set(on);
  // If it can't be stored, it holds until the app is closed.
  writeHintsOff(!on).catch(() => {});
}

/** For tests, which share this module. */
export function resetHints(): void {
  hints = null;
  reading = false;
}
