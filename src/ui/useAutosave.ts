import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { Character } from '../character/model';

export type SaveStatus = 'saved' | 'saving' | 'failed';
type SaveFn = (c: Character) => Promise<void>;

const DELAY_MS = 300;

/** Saves one character, one save at a time, so an older version never lands after a newer one. */
function createSaver(first: Character, saveFn: SaveFn, report: (status: SaveStatus) => void) {
  let latest = first;
  let stored = first;
  let running: Promise<void> | undefined;

  async function storeLatest() {
    const version = latest;
    if (version === stored) return;
    await saveFn(version);
    stored = version;
  }

  /** Resolves once the latest version is stored; rejects if that failed. */
  function flush(): Promise<void> {
    // With nothing running, the save starts at once: the page may be about to close.
    const run = running ? running.catch(() => {}).then(storeLatest) : storeLatest();
    running = run;
    const finish = (status: SaveStatus) => {
      if (running !== run) return; // a later save will report
      running = undefined;
      report(status);
    };
    run.then(
      () => finish(latest === stored ? 'saved' : 'saving'),
      () => finish('failed'),
    );
    return run;
  }

  return {
    flush,
    update(c: Character) {
      latest = c;
    },
    isStored: (c: Character) => c === stored,
  };
}

/**
 * Saves the character shortly after each change, and at once when the page is hidden or closed.
 * Follows one character only: give the component a `key` of the character's id.
 */
export function useAutosave(c: Character, saveFn: SaveFn): { status: SaveStatus; flush(): Promise<void> } {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [saver] = useState(() => createSaver(c, saveFn, setStatus));
  saver.update(c);

  useEffect(() => {
    if (saver.isStored(c)) return;
    // A failure stays on show until a save works.
    setStatus((s) => (s === 'failed' ? s : 'saving'));
    const timer = setTimeout(saver.flush, DELAY_MS);
    return () => clearTimeout(timer);
  }, [c]);

  // A layout effect cleans up during unmount, so the save starts before the next screen reads the
  // database. An ordinary effect's cleanup waits for a paint.
  useLayoutEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void saver.flush();
    };
    const onPageHide = () => void saver.flush();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      void saver.flush();
    };
  }, []);

  return { status, flush: saver.flush };
}
