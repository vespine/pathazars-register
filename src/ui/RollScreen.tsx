import { useEffect, useRef, useState } from 'preact/hooks';
import { duplicate, newCharacter, type Character } from '../character/model';
import type { Picture } from '../character/picture';
import { derive } from '../rules/derive';
import { readMeta, readPictures, requestPersistence, writeMeta, type Loaded, type Meta } from '../storage/db';
import { CouldNotOpen, LoadFailed } from './Alerts';
import { reminder } from './backupReminder';
import { Dialog } from './Dialog';
import { contentName, displayName, lastChanged } from './format';
import { heldHomebrew } from './heldHomebrew';
import { RestoreButton } from './ImportDialog';
import { useLibrary } from './LibraryContext';
import { postCharacter, postEverything } from './postCopy';
import { saveWithPictures } from './pictures/saveWithPictures';
import { ScreenHeading } from './ScreenHeading';
import { keep, loadLatest, strike, withUnsaved } from './unsaved';
import { useOnReturn } from './useOnReturn';
import { ABOUT_HREF, HOMEBREW_HREF, sheetHref } from './useRoute';

export interface Message {
  text: string;
  kind: 'done' | 'problem';
}

/** Every character on this device, and the ways in and out. */
export function RollScreen() {
  const [roll, setRoll] = useState<Loaded | 'loading' | 'failed'>('loading');
  const [message, setMessage] = useState<Message | null>(null);
  const [doomed, setDoomed] = useState<Character | null>(null);
  /** What is known of the last full backup, once it has been read. */
  const [meta, setMeta] = useState<Meta>();
  const [pictures, setPictures] = useState<Map<string, Picture>>(new Map());
  /** The entry to move the focus to, or the sign button if it has no id or isn't there. */
  const [focus, setFocus] = useState<{ id?: string } | null>(null);
  const signButton = useRef<HTMLButtonElement>(null);
  const signing = useRef(false);

  // If either can't be read, what was last known stands, and the rest of the roll carries on.
  const readBackupMeta = () => readMeta().then(setMeta, () => {});
  const showPictures = () => readPictures().then(setPictures, () => {});

  /** Reads the database again and shows it. If that fails, the list stays as it was. */
  const refresh = async (): Promise<Character[]> => {
    // Nothing waits for these.
    void showPictures();
    const [loaded] = await Promise.all([loadLatest(), readBackupMeta()]);
    setRoll(loaded);
    return loaded.characters;
  };
  const reload = () =>
    refresh().then(
      () => {},
      () => setRoll('failed'),
    );
  useEffect(() => void reload(), []);
  useOnReturn(() => void refresh().catch(() => {}));

  // Every time, because the browser may refuse at first and agree once the app is used more.
  const anyHere = typeof roll === 'object' && roll.characters.length + roll.homebrew.length > 0;
  useEffect(() => {
    if (anyHere) void requestPersistence();
  }, [anyHere]);

  // Once only, so later changes don't jump back.
  useEffect(() => {
    if (!focus) return;
    (document.querySelector<HTMLElement>('[data-focus] a') ?? signButton.current)?.focus();
    setFocus(null);
  }, [focus]);

  const problem = message?.kind === 'problem' && (
    <p class="alert" role="alert">
      {message.text}
    </p>
  );
  /** Says what is wrong with the file, if anything. */
  const say = (warning: string | null) => setMessage(warning === null ? null : { kind: 'problem', text: warning });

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
        {problem}
        <ul class="entries">
          {held.map((c, i) => (
            <li key={c.id} class="panel" aria-labelledby={`held-${i}`}>
              <h3 id={`held-${i}`}>{displayName(c)}</h3>
              <div class="toolbar">
                <a class="button primary" href={sheetHref(c.id)}>
                  Open
                </a>
                <button type="button" onClick={() => void postCharacter(c).then(say)}>
                  Post a copy (backup)
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const { characters, unreadable, unreadableHomebrew } = roll;
  const overdue = meta === undefined ? null : reminder(meta, roll, pictures);

  const sign = async () => {
    if (signing.current) return;
    signing.current = true;
    const c = newCharacter();
    if (characters.length === 0) void requestPersistence();
    // If this fails, the sheet says so.
    await keep(c).catch(() => {});
    location.hash = sheetHref(c.id);
  };

  const sayGone = (c: Character) =>
    setMessage({ kind: 'problem', text: `${displayName(c)} isn't here any more. Nothing was changed.` });

  // Another window may have changed things since the list was read. If the database can't be read
  // now, a copy of what is on screen is far better than none.
  const postAll = async () => {
    setMessage(null);
    // Taken before the read, so that a change made from now on still counts.
    const readAt = new Date().toISOString();
    const latest = await refresh().catch(() => null);
    const all = latest ?? characters;
    // Just what `postEverything` puts in the file.
    const inFile = [...all, ...heldHomebrew().items].map(({ id }) => id);
    if (inFile.length === 0) return;
    let posted: Awaited<ReturnType<typeof postEverything>>;
    try {
      posted = await postEverything(all, latest !== null);
    } catch {
      return setMessage({ kind: 'problem', text: "The backup couldn't be posted. Nothing was changed." });
    }
    if (!posted.complete) return say(posted.warning);
    setMessage({ kind: 'done', text: 'Check that the file is in your Downloads.' });
    // If this fails, the reminder stays.
    await writeMeta({ lastFullBackup: readAt, inFile }).then(readBackupMeta, () => {});
  };
  const postOne = async (listed: Character) => {
    setMessage(null);
    const latest = await refresh().catch(() => null);
    const c = (latest ?? characters).find(({ id }) => id === listed.id);
    if (!c) return sayGone(listed);
    say(await postCharacter(c, latest !== null));
  };

  const copy = async (listed: Character) => {
    setMessage(null);
    let c: Character;
    let whole: boolean;
    try {
      const original = (await refresh()).find(({ id }) => id === listed.id);
      if (!original) return sayGone(listed);
      c = duplicate(original);
      // "(copy)" alone is not a name.
      if (!original.name.trim()) c.name = original.name;
      const all = await readPictures().catch(() => null);
      const picture = all?.get(original.id);
      // Not `keep`: a copy that fails is simply not made.
      const saved = await saveWithPictures({
        characters: [c], homebrew: [], pictures: new Map(picture && [[c.id, picture]]),
      });
      whole = saved && all !== null;
    } catch {
      return setMessage({ kind: 'problem', text: "The copy couldn't be saved. Nothing was changed." });
    }
    await reload();
    if (!whole) setMessage({ kind: 'problem', text: "The copy was made, but its picture couldn't be copied." });
    // It may be far from the button that made it.
    setFocus({ id: c.id });
  };

  const remove = async (c: Character) => {
    setMessage(null);
    const next = characters[characters.findIndex(({ id }) => id === c.id) + 1];
    try {
      await strike(c.id);
    } catch {
      return setMessage({
        kind: 'problem',
        text: `${displayName(c)} couldn't be deleted. Nothing was changed.`,
      });
    }
    await reload();
    setFocus({ id: next?.id });
  };

  return (
    <div class="roll">
      <ScreenHeading>The roll</ScreenHeading>
      <p class="note">
        Characters and homebrew are kept only on this device. Clearing Chrome's data erases them, so
        post a copy (backup) regularly.
      </p>
      <div class="toolbar">
        <button ref={signButton} type="button" class="primary" onClick={sign}>
          Sign the register (new character)
        </button>
        <a class="button" href={HOMEBREW_HREF}>
          Homebrew
        </a>
        <RestoreButton onMessage={setMessage} reload={reload} />
        <button type="button" disabled={!anyHere} onClick={postAll}>
          Post a copy of everything (backup)
        </button>
        {overdue && <p class="note backup-note">{overdue}</p>}
      </div>
      {problem}
      <p class="done" role="status">
        {message?.kind === 'done' && message.text}
      </p>
      {unreadable.length > 0 && <CouldNotOpen records={unreadable} one="character" many="characters" />}
      {unreadableHomebrew.length > 0 && (
        <CouldNotOpen records={unreadableHomebrew} one="homebrew item" many="homebrew items" />
      )}
      {characters.length === 0 && unreadable.length === 0 && <p>No names in the register yet.</p>}
      <ul class="entries">
        {characters.map((c, i) => (
          <li key={c.id} class="panel" aria-labelledby={`entry-${i}`} data-focus={(focus !== null && c.id === focus.id) || undefined}>
            <h3 id={`entry-${i}`}>{displayName(c)}</h3>
            <Summary character={c} />
            <div class="toolbar">
              <a class="button primary" href={sheetHref(c.id)}>
                Open
              </a>
              <button type="button" onClick={() => copy(c)}>
                Duplicate
              </button>
              <button type="button" onClick={() => postOne(c)}>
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
  const library = useLibrary();
  const facts = [
    `Level ${c.level}`,
    contentName(library.species, c.speciesId),
    contentName(library.classes, c.classId),
    contentName(library.backgrounds, c.backgroundId),
  ].filter(Boolean);
  const holes = derive(c, library).holes.length;
  return (
    <>
      <p>{facts.join(', ')}</p>
      <p class="note">Last changed {lastChanged(c)}</p>
      <p class="note">
        {holes === 0 ? 'No holes' : holes === 1 ? '1 hole' : `${holes} holes`} in the record
      </p>
    </>
  );
}
