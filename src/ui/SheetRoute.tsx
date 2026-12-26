import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { makeBackup } from '../character/backup';
import type { Character } from '../character/model';
import { loadAll } from '../storage/db';
import { LoadFailed } from './Alerts';
import { downloadText } from './download';
import { PrintButton } from './PrintButton';
import { SheetScreen } from './SheetScreen';
import { hasFailed, keep, onSaveEverything, revive, unsaved } from './unsaved';
import { useAutosave, type SaveStatus } from './useAutosave';
import { ROLL_HREF } from './useRoute';

type Found = Character | 'loading' | 'missing' | 'failed';

/** One character's sheet, found by the id in the address. */
export function SheetRoute({ id, warning }: { id: string; warning: ComponentChildren }) {
  // An unsaved version is newer than anything in the database.
  const [found, setFound] = useState<Found>(() => unsaved(id) ?? 'loading');

  const load = () => {
    setFound('loading');
    loadAll().then(
      ({ characters }) => {
        const c = unsaved(id) ?? characters.find((k) => k.id === id);
        if (c) revive(id);
        setFound(c ?? 'missing');
      },
      () => setFound('failed'),
    );
  };
  useEffect(() => {
    if (found === 'loading') load();
  }, []);

  if (found === 'loading') return <>{warning}</>;
  if (typeof found !== 'string') return <OpenCharacter opened={found} warning={warning} />;
  return (
    <div class="stranded">
      {warning}
      {found === 'failed' ? <LoadFailed onRetry={load} /> : <p>That character isn't here.</p>}
      <p>
        <a class="button" href={ROLL_HREF}>
          Back to the roll
        </a>
      </p>
    </div>
  );
}

/** Holds the character being edited and keeps it saved. */
function OpenCharacter(p: { opened: Character; warning: ComponentChildren }) {
  const [character, setCharacter] = useState(p.opened);
  const [start] = useState<SaveStatus>(() =>
    hasFailed(p.opened.id) ? 'failed' : unsaved(p.opened.id) ? 'saving' : 'saved',
  );
  const { flush } = useAutosave(character, keep, start);
  useLayoutEffect(() => onSaveEverything(flush), []);
  const post = () => {
    const { filename, text } = makeBackup([character], new Date(), 'one');
    downloadText(filename, text);
  };
  return (
    <>
      {/* Stays in reach while there is something to warn about. */}
      <div class={p.warning ? 'sheet-bar stuck' : 'sheet-bar'}>
        {p.warning}
        <nav class="toolbar">
          <a class="button" href={ROLL_HREF}>
            Back to the roll
          </a>
          <button type="button" onClick={post}>
            Post a copy (backup)
          </button>
          <PrintButton name={character.name} />
        </nav>
      </div>
      <SheetScreen character={character} onChange={setCharacter} />
    </>
  );
}
