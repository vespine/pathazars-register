import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { Character } from '../character/model';

export type SaveStatus = 'saved' | 'saving' | 'failed';
type SaveFn = (c: Character) => Promise<void>;

const DELAY_MS = 300;

interface Save {
  version: Character;
  done: Promise<void>;
}

/** Saves one character. Only the newest save counts, for the status and for what is stored. */
function createSaver(
  first: Character,
  alreadyStored: boolean,
  saveFn: SaveFn,
  report: (status: SaveStatus) => void,
) {
  let latest = first;
  let stored = alreadyStored ? first : undefined;
  let newest: Save | undefined;

  /**
   * Starts saving the latest version now, unless that is already done or under way. An older save
   * may still be running: the database runs them in the order they were started.
   */
  function saveNow(): Promise<void> {
    if (latest === stored) return Promise.resolve();
    if (newest?.version === latest) return newest.done;
    const save: Save = { version: latest, done: saveFn(latest) };
    newest = save;
    const finish = (succeeded: boolean) => {
      if (newest !== save) return; // overtaken
      newest = undefined;
      if (succeeded) stored = save.version;
      report(!succeeded ? 'failed' : latest === stored ? 'saved' : 'saving');
    };
    save.done.then(
      () => finish(true),
      () => finish(false),
    );
    return save.done;
  }

  /** Lets a running save finish first. Resolves once the latest version is stored; rejects if that failed. */
  function flush(): Promise<void> {
    if (!newest || newest.version === latest) return saveNow();
    const run = newest.done.catch(() => {}).then(flush);
    run.catch(() => {}); // the status reports it, for callers that don't wait
    return run;
  }

  /** Waits for a running save. Then the character, if that very version is stored. */
  async function settled(): Promise<Character | undefined> {
    while (newest) await newest.done.catch(() => {});
    return latest === stored ? latest : undefined;
  }

  return {
    flush,
    saveNow,
    settled,
    isLatest: (c: Character) => c === latest,
    update(c: Character) {
      latest = c;
    },
    isStored: (c: Character) => c === stored,
  };
}

/**
 * Saves the character shortly after each change, and at once when the page is hidden or closed.
 * `saveFn` must store overlapping saves in the order they were started, as IndexedDB does.
 * Follows one character only: give the component a `key` of the character's id.
 * A `start` other than 'saved' means the first version is not stored yet, so it is saved too.
 */
export function useAutosave(
  c: Character,
  saveFn: SaveFn,
  start: SaveStatus = 'saved',
): {
  status: SaveStatus;
  flush(): Promise<void>;
  settled(): Promise<Character | undefined>;
  isLatest(c: Character): boolean;
} {
  const [status, setStatus] = useState<SaveStatus>(start);
  const [saver] = useState(() => createSaver(c, start === 'saved', saveFn, setStatus));
  saver.update(c);

  useEffect(() => {
    if (saver.isStored(c)) return;
    // A failure stays on show until a save works.
    setStatus((s) => (s === 'failed' ? s : 'saving'));
    const timer = setTimeout(saver.flush, DELAY_MS);
    return () => clearTimeout(timer);
  }, [c]);

  // Script may stop at any moment once the page is hidden, so these don't wait for a running save.
  // A layout effect cleans up during unmount, so the save starts before the next screen reads the
  // database. An ordinary effect's cleanup waits for a paint.
  useLayoutEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void saver.saveNow();
    };
    const onPageHide = () => void saver.saveNow();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      void saver.saveNow();
    };
  }, []);

  return { status, flush: saver.flush, settled: saver.settled, isLatest: saver.isLatest };
}
