import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { duplicate, newCharacter, type Character } from '../character/model';
import { readMeta, requestPersistence, writeMeta, type Meta } from '../storage/db';
import { CouldNotOpen, LoadFailed } from './Alerts';
import { reminder } from './backupReminder';
import { displayName } from './format';
import { heldHomebrew } from './heldHomebrew';
import { Booth } from './home/Booth';
import { PhineasSign } from './home/PhineasSign';
import { Poster } from './home/Poster';
import { useBoard, type BoardKind } from './home/useBoard';
import { RestoreButton } from './ImportDialog';
import { postCharacter, postEverything } from './postCopy';
import { ScreenHeading } from './ScreenHeading';
import { keep, strike, withUnsaved } from './unsaved';
import { ABOUT_HREF, HOMEBREW_HREF, sheetHref } from './useRoute';

const CHARACTERS: BoardKind<Character> = {
  of: ({ characters }) => characters,
  held: () => withUnsaved([]),
  isLatest: () => true,
  name: displayName,
  duplicate(original) {
    const copy = duplicate(original);
    // "(copy)" alone is not a name.
    return original.name.trim() ? copy : { ...copy, name: original.name };
  },
  contents: (c) => ({ characters: [c], homebrew: [], monsters: [] }),
  post: postCharacter,
  strike,
  menu: { delete: 'Strike from the register (delete)' },
};

/**
 * The home page: Pathazar's booth, every character on this device as a poster, and the ways in and out.
 * `notices` are what the app has to say on any screen.
 */
export function RollScreen({ notices }: { notices: ComponentChildren }) {
  /** What is known of the last full backup, once it has been read. */
  const [meta, setMeta] = useState<Meta>();
  // If it can't be read, what was last known stands, and the rest of the roll carries on.
  const readBackupMeta = () => readMeta().then(setMeta, () => {});
  const board = useBoard(CHARACTERS, readBackupMeta);
  const { loaded: roll, pictures, urlOf, onBroken, setMessage, say, refresh, reload, problem } = board;
  const signing = useRef(false);

  // Every time, because the browser may refuse at first and agree once the app is used more.
  const anyHere = typeof roll === 'object' && roll.characters.length + roll.homebrew.length + roll.monsters.length > 0;
  useEffect(() => {
    if (anyHere) void requestPersistence();
  }, [anyHere]);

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
    return page(
      [],
      <>
        <LoadFailed onRetry={board.retry} />
        {problem}
        <ul class="entries">
          {board.listed.map((c, i) => (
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

  return page(
    onBooth,
    <>
      <ScreenHeading class="visually-hidden">The roll</ScreenHeading>
      {overdue && <p class="backup-note">{overdue}</p>}
      {problem}
      {board.done}
      {unreadable.length > 0 && <CouldNotOpen records={unreadable} one="character" many="characters" />}
      {unreadableHomebrew.length > 0 && (
        <CouldNotOpen records={unreadableHomebrew} one="homebrew item" many="homebrew items" />
      )}
      {unreadableMonsters.length > 0 && <CouldNotOpen records={unreadableMonsters} one="monster" many="monsters" />}
      <div class="board">
        <button ref={board.firstButton} type="button" class="sign" onClick={sign}>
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
              onMore={() => board.onMore(c)}
              focus={c.id === board.focusOn}
            />
          ))}
        </ul>
      </div>
      <PhineasSign />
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
        Characters, homebrew and monsters are kept only on this device. Clearing Chrome's data erases them, so
        post a copy (backup) regularly.
      </p>
      {board.boxes}
    </>,
  );
}
