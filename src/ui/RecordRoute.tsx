// Opens one record by the id in the address and keeps it saved: a character on its sheet, homebrew
// in its form, or a monster on its page.

import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Loaded } from '../storage/db';
import { LoadFailed } from './Alerts';
import type { Kept, Keeper } from './keeper';
import { ScreenHeading } from './ScreenHeading';
import { loadLatest } from './unsaved';
import { useAutosave, type SaveStatus } from './useAutosave';
import { useOnReturn } from './useOnReturn';

/** What the kinds of record differ in. */
export interface RecordKind<T extends Kept> {
  keeper: Pick<Keeper<T>, 'keep' | 'onSaveEverything' | 'unsaved' | 'hasFailed' | 'revive'>;
  /** What the database holds for this id. A record it cannot read has failed, and is not missing. */
  find(id: string, loaded: Loaded): T | 'missing' | 'failed';
  /** Whether another window has deleted it. */
  gone(id: string, loaded: Loaded): boolean;
  /**
   * What a screen's change makes of the record. Without it, the screens date their changes themselves. One that
   * changes nothing gives back the record that was there, so nothing is saved.
   */
  changed?(before: T, after: T): T;
  /** In "Your characters couldn't be opened." */
  many: string;
  missing: string;
  back: { href: string; words: string };
}

interface Props<T extends Kept> {
  id: string;
  kind: RecordKind<T>;
  warning: ComponentChildren;
  /** The screen for the record that is open. */
  children(record: T, onChange: (record: T) => void): ComponentChildren;
}

export function RecordRoute<T extends Kept>(p: Props<T>) {
  type Found = T | 'loading' | 'missing' | 'failed';
  const { id, kind, warning } = p;
  // An unsaved version is newer than anything in the database.
  const [found, setFound] = useState<Found>(() => kind.keeper.unsaved(id) ?? 'loading');
  /** How many times another window's version has replaced the one here. */
  const [replaced, setReplaced] = useState(0);

  const load = () => {
    setFound('loading');
    loadLatest().then(
      (loaded) => {
        const result = kind.find(id, loaded);
        if (typeof result !== 'string') kind.keeper.revive(id);
        setFound(result);
      },
      () => setFound('failed'),
    );
  };
  useEffect(() => {
    if (found === 'loading') load();
  }, []);

  if (found === 'loading') return <>{warning}</>;
  if (typeof found !== 'string') {
    const replace = (newFound: T | 'missing' | 'failed') => {
      setFound(newFound);
      setReplaced((n) => n + 1);
    };
    // The key starts the screen afresh for a version from another window, so nothing half-typed or
    // half-chosen in the old one is applied to the new one. It is a count, not a date, because the
    // version put back may be the very one the screen was opened with.
    return (
      <OpenRecord key={replaced} opened={found} kind={kind} onChangedElsewhere={replace}>
        {p.children}
      </OpenRecord>
    );
  }
  return (
    <div class="stranded">
      {warning}
      {found === 'failed' ? (
        <LoadFailed what={kind.many} onRetry={load} />
      ) : (
        <ScreenHeading>{kind.missing}</ScreenHeading>
      )}
      <p>
        <a class="button" href={kind.back.href}>
          {kind.back.words}
        </a>
      </p>
    </div>
  );
}

/** Holds the record being edited and keeps it saved. */
function OpenRecord<T extends Kept>(p: {
  opened: T;
  kind: RecordKind<T>;
  onChangedElsewhere(found: T | 'missing' | 'failed'): void;
  children: Props<T>['children'];
}) {
  const { id } = p.opened;
  const { keeper, find, gone, changed } = p.kind;
  const [record, setRecord] = useState<T>(p.opened);
  const [start] = useState<SaveStatus>(() => (keeper.hasFailed(id) ? 'failed' : keeper.unsaved(id) ? 'saving' : 'saved'));
  const { flush, settled, isLatest } = useAutosave(record, keeper.keep, start);
  const open = useRef(true);
  useLayoutEffect(() => {
    const stop = keeper.onSaveEverything(flush);
    return () => {
      stop();
      open.current = false;
    };
  }, []);

  /** Shows what another window has done. A change made here since the last save is never replaced. */
  const lookAgain = async () => {
    const before = await settled();
    let loaded: Loaded;
    try {
      loaded = await loadLatest();
    } catch {
      return; // what is on screen is still the best there is
    }
    if (!open.current) return;
    // A deletion is the one thing that beats a change made here.
    if (gone(id, loaded)) return p.onChangedElsewhere('missing');
    if (!before || !isLatest(before)) return;
    const result = find(id, loaded);
    // Missing but not deleted: the database was wiped, and this is the only copy.
    if (result === 'missing') return;
    // Ours was stored, so a different one was stored after it, even if it is an older backup.
    if (result === 'failed' || result.updatedAt !== before.updatedAt) p.onChangedElsewhere(result);
  };
  useOnReturn(() => void lookAgain());

  const change = (after: T) => setRecord((before) => (changed ? changed(before, after) : after));
  return <>{p.children(record, change)}</>;
}

/** The bar above the record. It stays in reach while there is something to warn about. */
export function RecordBar(p: {
  warning: ComponentChildren;
  back: RecordKind<Kept>['back'];
  /** Posts a copy, and gives back what is missing from it or may be out of date. */
  post(): string | null | Promise<string | null>;
  /** What he should know before he does. */
  beforePosting?: string;
  children?: ComponentChildren;
}) {
  const [lacking, setLacking] = useState<string | null>(null);
  const noteId = useId();
  const postButton = (
    <button type="button" aria-describedby={p.beforePosting && noteId} onClick={async () => setLacking(await p.post())}>
      Post a copy (backup)
    </button>
  );
  return (
    <div class={p.warning ? 'sheet-bar stuck' : 'sheet-bar'}>
      {p.warning}
      <nav class="toolbar">
        <a class="button" href={p.back.href}>
          {p.back.words}
        </a>
        {p.beforePosting ? (
          <div class="post-option">
            {postButton}
            <p class="note" id={noteId}>
              {p.beforePosting}
            </p>
          </div>
        ) : (
          postButton
        )}
        {p.children}
      </nav>
      {lacking && (
        <p class="alert" role="alert">
          {lacking}
        </p>
      )}
    </div>
  );
}
