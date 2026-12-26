import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Character } from '../character/model';
import type { Loaded } from '../storage/db';
import { LoadFailed } from './Alerts';
import { displayName } from './format';
import { postCharacter } from './postCopy';
import { PrintButton } from './PrintButton';
import { ScreenHeading } from './ScreenHeading';
import { SheetScreen } from './SheetScreen';
import { hasFailed, keep, loadLatest, onSaveEverything, revive, unsaved } from './unsaved';
import { useAutosave, type SaveStatus } from './useAutosave';
import { useOnReturn } from './useOnReturn';
import { ROLL_HREF } from './useRoute';

type Found = Character | 'loading' | 'missing' | 'failed';

/** What the database holds for this id. A record it cannot read is not missing. */
const find = (id: string, { characters, unreadable }: Loaded): Exclude<Found, 'loading'> =>
  characters.find((c) => c.id === id) ?? (unreadable.some((u) => u.id === id) ? 'failed' : 'missing');

/** One character's sheet, found by the id in the address. */
export function SheetRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  // An unsaved version is newer than anything in the database.
  const [found, setFound] = useState<Found>(() => unsaved(id) ?? 'loading');
  /** How many times another window's version has replaced the one here. */
  const [replaced, setReplaced] = useState(0);

  const load = () => {
    setFound('loading');
    loadLatest().then(
      (loaded) => {
        const result = find(id, loaded);
        if (typeof result !== 'string') revive(id);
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
    const replace = (newFound: Found) => {
      setFound(newFound);
      setReplaced((n) => n + 1);
    };
    // The key starts the sheet afresh for a version from another window, so nothing half-typed or
    // half-chosen in the old one is applied to the new one. It is a count, not a date, because the
    // version put back may be the very one the sheet was opened with.
    return <OpenCharacter key={replaced} opened={found} warning={warning} onChangedElsewhere={replace} />;
  }
  return (
    <div class="stranded">
      {warning}
      {found === 'failed' ? (
        <LoadFailed onRetry={load} />
      ) : (
        <ScreenHeading>That character isn't here.</ScreenHeading>
      )}
      <p>
        <a class="button" href={ROLL_HREF}>
          Back to the roll
        </a>
      </p>
    </div>
  );
}

/** Holds the character being edited and keeps it saved. */
function OpenCharacter(p: {
  opened: Character;
  warning: ComponentChildren;
  onChangedElsewhere(found: Found): void;
}) {
  const { id } = p.opened;
  const [character, setCharacter] = useState(p.opened);
  const [start] = useState<SaveStatus>(() => (hasFailed(id) ? 'failed' : unsaved(id) ? 'saving' : 'saved'));
  const { flush, settled, isLatest } = useAutosave(character, keep, start);
  /** What is missing from a posted copy, or may be out of date. */
  const [lacking, setLacking] = useState<string | null>(null);
  const open = useRef(true);
  useLayoutEffect(() => {
    const stop = onSaveEverything(flush);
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
    if (loaded.gone.includes(id)) return p.onChangedElsewhere('missing');
    if (!before || !isLatest(before)) return;
    const result = find(id, loaded);
    // Missing but not deleted: the database was wiped, and this is the only copy.
    if (result === 'missing') return;
    // Ours was stored, so a different one was stored after it, even if it is an older backup.
    if (result === 'failed' || result.updatedAt !== before.updatedAt) p.onChangedElsewhere(result);
  };
  useOnReturn(() => void lookAgain());

  return (
    <>
      <ScreenHeading class="visually-hidden">Character sheet: {displayName(character)}</ScreenHeading>
      {/* Stays in reach while there is something to warn about. */}
      <div class={p.warning ? 'sheet-bar stuck' : 'sheet-bar'}>
        {p.warning}
        <nav class="toolbar">
          <a class="button" href={ROLL_HREF}>
            Back to the roll
          </a>
          <button type="button" onClick={() => setLacking(postCharacter(character))}>
            Post a copy (backup)
          </button>
          <PrintButton name={character.name} />
        </nav>
        {lacking && (
          <p class="alert" role="alert">
            {lacking}
          </p>
        )}
      </div>
      <SheetScreen character={character} onChange={setCharacter} />
    </>
  );
}
