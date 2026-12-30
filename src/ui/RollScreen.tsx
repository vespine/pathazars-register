import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { duplicate, newCharacter, type Character } from '../character/model';
import type { Picture } from '../character/picture';
import {
  readMeta, readPictures, removePicture, requestPersistence, savePicture, writeMeta, type Loaded, type Meta,
} from '../storage/db';
import { CouldNotOpen, LoadFailed } from './Alerts';
import { reminder } from './backupReminder';
import { Dialog } from './Dialog';
import { displayName } from './format';
import { heldHomebrew } from './heldHomebrew';
import { Booth } from './home/Booth';
import { Poster } from './home/Poster';
import { PosterMenu } from './home/PosterMenu';
import { usePictureUrls } from './home/usePictureUrls';
import { RestoreButton } from './ImportDialog';
import { PictureDialog } from './pictures/PictureDialog';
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

/**
 * The home page: Pathazar's booth, every character on this device as a poster, and the ways in and out.
 * `notices` are what the app has to say on any screen.
 */
export function RollScreen({ notices }: { notices: ComponentChildren }) {
  const [roll, setRoll] = useState<Loaded | 'loading' | 'failed'>('loading');
  const [message, setMessage] = useState<Message | null>(null);
  /** The one whose ⋯ box is open. */
  const [chosen, setChosen] = useState<Character | null>(null);
  const [doomed, setDoomed] = useState<Character | null>(null);
  /** The file he picked, and for whom. */
  const [picked, setPicked] = useState<{ character: Character; file: File } | null>(null);
  /** What is known of the last full backup, once it has been read. */
  const [meta, setMeta] = useState<Meta>();
  /** Undefined until they have been read, or couldn't be. */
  const [pictures, setPictures] = useState<Map<string, Picture>>();
  const { urlOf, onBroken } = usePictureUrls(pictures);
  /** The entry to move the focus to, or the sign button if it has no id or isn't there. */
  const [focus, setFocus] = useState<{ id?: string } | null>(null);
  const signButton = useRef<HTMLButtonElement>(null);
  const signing = useRef(false);
  const pictureInput = useRef<HTMLInputElement>(null);
  const pictureFor = useRef<Character | null>(null);

  // If either can't be read, what was last known stands, and the rest of the roll carries on.
  const readBackupMeta = () => readMeta().then(setMeta, () => {});
  const showPictures = () => readPictures().then(setPictures, () => setPictures((known) => known ?? new Map()));

  /** Reads the database again and shows it. If that fails, the list stays as it was. */
  const refresh = async (): Promise<Loaded> => {
    // Nothing waits for these.
    void showPictures();
    const [loaded] = await Promise.all([loadLatest(), readBackupMeta()]);
    setRoll(loaded);
    return loaded;
  };
  const reload = () =>
    refresh().then(
      () => {},
      () => setRoll('failed'),
    );
  useEffect(() => void reload(), []);
  useOnReturn(() => void refresh().catch(() => {}));

  // Every time, because the browser may refuse at first and agree once the app is used more.
  const anyHere = typeof roll === 'object' && roll.characters.length + roll.homebrew.length + roll.monsters.length > 0;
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

  /** The booth stays as it is while what is below it changes. */
  const page = (onBooth: string[], below: ComponentChildren) => (
    <>
      <Booth pictures={onBooth} onBroken={onBroken} />
      <div class="roll">
        {notices}
        {below}
      </div>
    </>
  );

  if (roll === 'loading') return page([], null);
  if (roll === 'failed') {
    // What is only in memory can still be opened and backed up.
    const held = withUnsaved([]);
    return page(
      [],
      <>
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
      </>,
    );
  }

  const { characters, unreadable, unreadableHomebrew, unreadableMonsters } = roll;
  const overdue = meta === undefined ? null : reminder(meta, roll, pictures ?? new Map());
  /** When the character or its picture was last changed. */
  const changed = (c: Character) => [c.updatedAt, pictures?.get(c.id)?.updatedAt ?? ''].sort()[1]!;
  const onBooth = characters
    .filter(({ id }) => urlOf(id))
    .sort((a, b) => changed(b).localeCompare(changed(a)))
    .map(({ id }) => urlOf(id)!);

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
    const { characters: all, monsters, monstersFailed } = latest ?? roll;
    // Just what `postEverything` puts in the file.
    const inFile = [...all, ...monsters, ...heldHomebrew().items].map(({ id }) => id);
    if (inFile.length === 0) return;
    let posted: Awaited<ReturnType<typeof postEverything>>;
    try {
      posted = await postEverything(all, latest !== null, monsters, !monstersFailed);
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
    const c = (latest?.characters ?? characters).find(({ id }) => id === listed.id);
    if (!c) return sayGone(listed);
    say(await postCharacter(c, latest !== null));
  };

  const copy = async (listed: Character) => {
    setMessage(null);
    let c: Character;
    let whole: boolean;
    try {
      const original = (await refresh()).characters.find(({ id }) => id === listed.id);
      if (!original) return sayGone(listed);
      c = duplicate(original);
      // "(copy)" alone is not a name.
      if (!original.name.trim()) c.name = original.name;
      const all = await readPictures().catch(() => null);
      const picture = all?.get(original.id);
      // Not `keep`: a copy that fails is simply not made.
      const saved = await saveWithPictures({
        characters: [c], homebrew: [], monsters: [], pictures: new Map(picture && [[c.id, picture]]),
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

  const pinUp = async (c: Character, picture: Picture) => {
    setMessage(null);
    const latest = await refresh().catch(() => null);
    if (latest && !latest.characters.some(({ id }) => id === c.id)) return sayGone(c);
    try {
      await savePicture(c.id, picture);
    } catch {
      return setMessage({ kind: 'problem', text: "The picture couldn't be saved. Nothing was changed." });
    }
    await showPictures();
  };
  const takeOff = async (c: Character) => {
    setMessage(null);
    try {
      await removePicture(c.id);
    } catch {
      return setMessage({ kind: 'problem', text: "The picture couldn't be taken off. Nothing was changed." });
    }
    await showPictures();
  };

  return page(
    onBooth,
    <>
      <ScreenHeading class="visually-hidden">The roll</ScreenHeading>
      {overdue && <p class="backup-note">{overdue}</p>}
      {problem}
      <p class="done" role="status">
        {message?.kind === 'done' && message.text}
      </p>
      {unreadable.length > 0 && <CouldNotOpen records={unreadable} one="character" many="characters" />}
      {unreadableHomebrew.length > 0 && (
        <CouldNotOpen records={unreadableHomebrew} one="homebrew item" many="homebrew items" />
      )}
      {unreadableMonsters.length > 0 && <CouldNotOpen records={unreadableMonsters} one="monster" many="monsters" />}
      <div class="board">
        <button ref={signButton} type="button" class="sign" onClick={sign}>
          <span class="plus" aria-hidden="true" />
          <strong>Sign the register</strong> <span>(new character)</span>
        </button>
        {characters.length === 0 && unreadable.length === 0 && <p>No names in the register yet.</p>}
        <ul>
          {characters.map((c) => (
            <Poster
              key={c.id}
              character={c}
              picture={urlOf(c.id)}
              onBroken={onBroken}
              onMore={() => setChosen(c)}
              focus={focus !== null && c.id === focus.id}
            />
          ))}
        </ul>
      </div>
      <div class="toolbar">
        <a class="button" href={HOMEBREW_HREF}>
          Homebrew
        </a>
        <button type="button" disabled={!anyHere} onClick={postAll}>
          Post a copy of everything (backup)
        </button>
        <RestoreButton onMessage={setMessage} reload={reload} />
        <a class="button" href={ABOUT_HREF}>
          About
        </a>
      </div>
      <p class="kept-here">
        Characters and homebrew are kept only on this device. Clearing Chrome's data erases them, so
        post a copy (backup) regularly.
      </p>
      <input
        ref={pictureInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="Picture file"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // So that the same file can be picked again.
          e.currentTarget.value = '';
          if (file && pictureFor.current) setPicked({ character: pictureFor.current, file });
        }}
      />
      {chosen && (
        <PosterMenu
          character={chosen}
          hasPicture={pictures?.has(chosen.id) ?? false}
          onClose={() => setChosen(null)}
          actions={{
            onPicture: () => {
              pictureFor.current = chosen;
              pictureInput.current!.click();
            },
            onTakeOff: () => void takeOff(chosen),
            onDuplicate: () => void copy(chosen),
            onPost: () => void postOne(chosen),
            onDelete: () => setDoomed(chosen),
          }}
        />
      )}
      {picked && (
        <PictureDialog
          name={displayName(picked.character)}
          file={picked.file}
          onPin={(picture) => void pinUp(picked.character, picture)}
          onClose={() => setPicked(null)}
        />
      )}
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
    </>,
  );
}
