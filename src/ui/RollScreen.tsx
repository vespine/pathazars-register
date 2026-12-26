import { useEffect, useRef, useState } from 'preact/hooks';
import { makeBackup } from '../character/backup';
import { duplicate, newCharacter, type Character } from '../character/model';
import { library } from '../content';
import { derive } from '../rules/derive';
import { loadAll, requestPersistence, save, type Loaded } from '../storage/db';
import { LoadFailed } from './Alerts';
import { Dialog } from './Dialog';
import { downloadText } from './download';
import { displayName } from './format';
import { RestoreButton } from './ImportDialog';
import { keep, strike, withUnsaved } from './unsaved';
import { ABOUT_HREF, sheetHref } from './useRoute';

export interface Message {
  text: string;
  kind: 'done' | 'problem';
}

function post(characters: Character[], scope: 'all' | 'one') {
  const { filename, text } = makeBackup(characters, new Date(), scope);
  downloadText(filename, text);
}

/** Every character on this device, and the ways in and out. */
export function RollScreen() {
  const [roll, setRoll] = useState<Loaded | 'loading' | 'failed'>('loading');
  const [message, setMessage] = useState<Message | null>(null);
  const [doomed, setDoomed] = useState<Character | null>(null);
  const [copyId, setCopyId] = useState<string | null>(null);
  const signing = useRef(false);

  /** Reads the database again. The list stays on screen meanwhile. */
  const reload = () =>
    loadAll().then(
      (loaded) => setRoll({ ...loaded, characters: withUnsaved(loaded.characters) }),
      () => setRoll('failed'),
    );
  useEffect(() => void reload(), []);
  // The copy may be far from the button that made it. Once only, so later changes don't jump back.
  useEffect(() => {
    if (!copyId) return;
    document.querySelector<HTMLElement>('[data-copy] a')?.focus();
    setCopyId(null);
  }, [copyId]);

  if (roll === 'loading') return null;
  if (roll === 'failed') {
    // What is only in memory can still be opened and backed up.
    const held = withUnsaved([]);
    return (
      <div class="roll">
        <LoadFailed
          onRetry={() => {
            setRoll('loading');
            void reload();
          }}
        />
        <ul class="entries">
          {held.map((c, i) => (
            <li key={c.id} class="panel" aria-labelledby={`held-${i}`}>
              <h3 id={`held-${i}`}>{displayName(c)}</h3>
              <div class="toolbar">
                <a class="button primary" href={sheetHref(c.id)}>
                  Open
                </a>
                <button type="button" onClick={() => post([c], 'one')}>
                  Post a copy (backup)
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const { characters, unreadable } = roll;

  const sign = async () => {
    if (signing.current) return;
    signing.current = true;
    const c = newCharacter();
    if (characters.length === 0) void requestPersistence();
    // If this fails, the sheet says so.
    await keep(c).catch(() => {});
    location.hash = sheetHref(c.id);
  };

  const copy = async (original: Character) => {
    setMessage(null);
    const c = duplicate(original);
    // "(copy)" alone is not a name.
    if (!original.name.trim()) c.name = original.name;
    try {
      // Not `keep`: a copy that fails is simply not made.
      await save(c);
    } catch {
      return setMessage({ kind: 'problem', text: "The copy couldn't be saved. Nothing was changed." });
    }
    await reload();
    setCopyId(c.id);
  };

  const remove = async (c: Character) => {
    setMessage(null);
    try {
      await strike(c.id);
    } catch {
      return setMessage({
        kind: 'problem',
        text: `${displayName(c)} couldn't be deleted. Nothing was changed.`,
      });
    }
    await reload();
  };

  return (
    <div class="roll">
      <h2>The roll</h2>
      <p class="note">
        Characters are kept only on this device. Clearing Chrome's data erases them, so post a copy
        (backup) regularly.
      </p>
      <div class="toolbar">
        <button type="button" class="primary" onClick={sign}>
          Sign the register (new character)
        </button>
        <RestoreButton onMessage={setMessage} reload={reload} />
        <button type="button" disabled={characters.length === 0} onClick={() => post(characters, 'all')}>
          Post a copy of everything (backup)
        </button>
      </div>
      {message?.kind === 'problem' && (
        <p class="alert" role="alert">
          {message.text}
        </p>
      )}
      <p class="done" role="status">
        {message?.kind === 'done' && message.text}
      </p>
      {unreadable.length > 0 && <Unreadable records={unreadable} />}
      {characters.length === 0 && unreadable.length === 0 && <p>No names in the register yet.</p>}
      <ul class="entries">
        {characters.map((c, i) => (
          <li key={c.id} class="panel" aria-labelledby={`entry-${i}`} data-copy={c.id === copyId || undefined}>
            <h3 id={`entry-${i}`}>{displayName(c)}</h3>
            <Summary character={c} />
            <div class="toolbar">
              <a class="button primary" href={sheetHref(c.id)}>
                Open
              </a>
              <button type="button" onClick={() => copy(c)}>
                Duplicate
              </button>
              <button type="button" onClick={() => post([c], 'one')}>
                Post a copy (backup)
              </button>
              <button type="button" class="danger" onClick={() => setDoomed(c)}>
                Strike from the register (delete)
              </button>
            </div>
          </li>
        ))}
      </ul>
      <p>
        <a class="button" href={ABOUT_HREF}>
          About this register
        </a>
      </p>
      {doomed && (
        <Dialog
          title={`Delete ${displayName(doomed)}? This can't be undone unless you have a backup.`}
          onClose={() => setDoomed(null)}
          buttons={(close) => (
            <>
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button
                type="button"
                class="danger"
                onClick={() => {
                  void remove(doomed);
                  close();
                }}
              >
                Delete
              </button>
            </>
          )}
        />
      )}
    </div>
  );
}

function Summary({ character: c }: { character: Character }) {
  const named = (id: string | null, items: { id: string; name: string }[]) =>
    id === null ? [] : [items.find((i) => i.id === id)?.name ?? 'Not in this version'];
  const facts = [
    `Level ${c.level}`,
    ...named(c.speciesId, library.species),
    ...named(c.classId, library.classes),
    ...named(c.backgroundId, library.backgrounds),
  ];
  const holes = derive(c, library).holes.length;
  return (
    <>
      <p>{facts.join(', ')}</p>
      <p class="note">
        {holes === 0 ? 'No holes' : holes === 1 ? '1 hole' : `${holes} holes`} in the record
      </p>
    </>
  );
}

function Unreadable({ records }: { records: Loaded['unreadable'] }) {
  const n = records.length;
  return (
    <p class="notice">
      {n === 1
        ? "1 character couldn't be opened. It has not been deleted."
        : `${n} characters couldn't be opened. They have not been deleted.`}
      {records.some((r) => r.reason === 'newer') && ' Updating the app may help.'}
      {` Copies you post won't include ${n === 1 ? 'it' : 'them'}.`}
    </p>
  );
}
