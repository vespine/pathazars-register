// Changes that are not yet known to be stored, held in memory so that moving between screens never
// drops them. One keeper looks after one kind of record.

export interface Kept {
  id: string;
  updatedAt: string;
}

/** Must run overlapping calls in the order they were made, as IndexedDB does. */
export interface Store<T> {
  save(record: T): Promise<void>;
  remove(id: string): Promise<void>;
}

export type Keeper<T extends Kept> = ReturnType<typeof createKeeper<T>>;

export function createKeeper<T extends Kept>(store: Store<T>) {
  const pending = new Map<string, T>();
  const failed = new Set<string>();
  /** Deletes still under way. */
  const striking = new Map<string, Promise<void>>();
  /** Deleted ids, so that a save arriving late cannot bring one back. */
  const struck = new Set<string>();
  const listeners = new Set<() => void>();
  /** Saves what an open screen has not handed to `keep` yet. */
  const flushes = new Set<() => Promise<void>>();

  const tell = () => listeners.forEach((listener) => listener());

  /** Saves the record, remembering it until that has worked. */
  function keep(record: T): Promise<void> {
    const { id } = record;
    if (struck.has(id)) return Promise.resolve();
    pending.set(id, record);
    const deletion = striking.get(id);
    // While a delete is running the change is only held. It is saved if the delete fails.
    const done = deletion
      ? deletion.catch(() => (pending.get(id) === record ? store.save(record) : undefined))
      : store.save(record);
    const settle = (ok: boolean) => {
      if (pending.get(id) !== record) return; // overtaken, or no longer wanted
      if (ok) forget(id);
      else failed.add(id);
      tell();
    };
    done.then(
      () => settle(true),
      () => settle(false),
    );
    return done;
  }

  /** Has `flush` called by `saveEverything`, until the returned function is called. */
  function onSaveEverything(flush: () => Promise<void>): () => void {
    flushes.add(flush);
    return () => void flushes.delete(flush);
  }

  /** Saves every change on every screen, trying failed ones again. Rejects if any cannot be saved. */
  async function saveEverything(): Promise<void> {
    await Promise.all([...flushes].map((flush) => flush()));
    await Promise.all([...pending.values()].map(keep));
  }

  /** The version still waiting to be stored, if there is one. */
  const unsaved = (id: string): T | undefined => pending.get(id);

  const hasFailed = (id: string): boolean => failed.has(id);
  const anyFailed = (): boolean => failed.size > 0;

  /**
   * Another window deleted these. That beats a change held here, so the change is dropped and never
   * saved back.
   */
  function deletedElsewhere(ids: string[]): void {
    for (const id of ids) {
      struck.add(id);
      if (pending.has(id)) forget(id);
    }
  }

  /** The stored records with the unsaved changes on top, newest first. */
  function withUnsaved(stored: T[]): T[] {
    const all = new Map(stored.map((record) => [record.id, record]));
    for (const record of pending.values()) all.set(record.id, record);
    return [...all.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  /** Drops what is held for this id, because something else is now the truth. */
  function forget(id: string): void {
    pending.delete(id);
    failed.delete(id);
    tell();
  }

  /** It was found again, after an import, so it may be saved again. */
  function revive(id: string): void {
    struck.delete(id);
  }

  /** Deletes a record for good. Rejects, changing nothing, if that fails. */
  function strike(id: string): Promise<void> {
    const deletion = store.remove(id).then(
      () => {
        striking.delete(id);
        struck.add(id);
        forget(id);
      },
      (error: unknown) => {
        striking.delete(id);
        throw error;
      },
    );
    striking.set(id, deletion);
    return deletion;
  }

  /** Has `listener` called when a save has worked or failed, or a change is dropped. */
  function listen(listener: () => void): () => void {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  }

  /** For tests, which share the keepers. */
  function reset(): void {
    pending.clear();
    failed.clear();
    striking.clear();
    struck.clear();
    flushes.clear();
  }

  return {
    keep, onSaveEverything, saveEverything, unsaved, hasFailed, anyFailed, deletedElsewhere,
    withUnsaved, forget, revive, strike, listen, reset,
  };
}
