import { useEffect, useLayoutEffect, useState } from 'preact/hooks';

export type SaveStatus = 'saved' | 'saving' | 'failed';
type SaveFn<T> = (record: T) => Promise<void>;

const DELAY_MS = 300;

interface Save<T> {
  version: T;
  done: Promise<void>;
}

/** Saves one record. Only the newest save counts, for the status and for what is stored. */
function createSaver<T>(
  first: T,
  alreadyStored: boolean,
  saveFn: SaveFn<T>,
  report: (status: SaveStatus) => void,
) {
  let latest = first;
  let stored = alreadyStored ? first : undefined;
  let newest: Save<T> | undefined;

  /**
   * Starts saving the latest version now, unless that is already done or under way. An older save
   * may still be running: the database runs them in the order they were started.
   */
  function saveNow(): Promise<void> {
    if (latest === stored) return Promise.resolve();
    if (newest?.version === latest) return newest.done;
    const save: Save<T> = { version: latest, done: saveFn(latest) };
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

  /** Waits for a running save. Then the record, if that very version is stored. */
  async function settled(): Promise<T | undefined> {
    while (newest) await newest.done.catch(() => {});
    return latest === stored ? latest : undefined;
  }

  return {
    flush,
    saveNow,
    settled,
    isLatest: (record: T) => record === latest,
    update(record: T) {
      latest = record;
    },
    isStored: (record: T) => record === stored,
  };
}

/**
 * Saves the record shortly after each change, and at once when the page is hidden or closed.
 * `saveFn` must store overlapping saves in the order they were started, as IndexedDB does.
 * Follows one record only: give the component a `key` of the record's id.
 * A `start` other than 'saved' means the first version is not stored yet, so it is saved too.
 */
export function useAutosave<T>(
  record: T,
  saveFn: SaveFn<T>,
  start: SaveStatus = 'saved',
): {
  status: SaveStatus;
  flush(): Promise<void>;
  settled(): Promise<T | undefined>;
  isLatest(record: T): boolean;
} {
  const [status, setStatus] = useState<SaveStatus>(start);
  const [saver] = useState(() => createSaver(record, start === 'saved', saveFn, setStatus));
  saver.update(record);

  useEffect(() => {
    if (saver.isStored(record)) return;
    // A failure stays on show until a save works.
    setStatus((s) => (s === 'failed' ? s : 'saving'));
    const timer = setTimeout(saver.flush, DELAY_MS);
    return () => clearTimeout(timer);
  }, [record]);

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
