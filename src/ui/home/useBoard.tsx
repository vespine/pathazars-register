// A notice board: the characters on the home page, or the monsters in the catalogue. It reads what is on it,
// and does everything that is behind ⋯ on a poster.

import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Contents } from '../../character/backup';
import type { Picture } from '../../character/picture';
import { readPictures, removePicture, savePicture, type Loaded } from '../../storage/db';
import { Dialog } from '../Dialog';
import type { Kept } from '../keeper';
import { PictureDialog } from '../pictures/PictureDialog';
import { saveWithPictures } from '../pictures/saveWithPictures';
import { loadLatest } from '../unsaved';
import { useOnReturn } from '../useOnReturn';
import { PosterMenu, type MenuWords } from './PosterMenu';
import { usePictureUrls } from './usePictureUrls';

export interface Message {
  text: string;
  kind: 'done' | 'problem';
}

/** What the kinds of record that have posters differ in. */
export interface BoardKind<T extends Kept> {
  /** Those on the board. */
  of(loaded: Loaded): T[];
  /** Those that are only in memory, for when nothing can be read. */
  held(): T[];
  /** Whether they were read just now, and are not only what was known before. */
  isLatest(loaded: Loaded): boolean;
  name(record: T): string;
  /** A new one just like it. */
  duplicate(record: T): T;
  /** With nothing else in it. */
  contents(record: T): Omit<Contents, 'pictures'>;
  /** Posts a copy, and gives back what he must be told of it. */
  post(record: T, isLatest: boolean): Promise<string | null>;
  strike(id: string): Promise<void>;
  menu: MenuWords;
}

export interface Board<T extends Kept> {
  loaded: Loaded | 'loading' | 'failed';
  /** Those to show. */
  listed: T[];
  /** Undefined until they have been read, or couldn't be. */
  pictures: Map<string, Picture> | undefined;
  urlOf(id: string): string | null | undefined;
  onBroken(url: string): void;
  /** Opens the box behind ⋯. */
  onMore(record: T): void;
  /** The one whose poster takes the focus. */
  focusOn: string | undefined;
  /** What takes it if there is no such poster. */
  firstButton: RefObject<HTMLButtonElement | null>;
  setMessage(message: Message | null): void;
  /** Says what is wrong with a posted file, if anything. */
  say(warning: string | null): void;
  /** Reads the database again and shows it. If that fails, the board stays as it was. */
  refresh(): Promise<Loaded>;
  /** The same, but a failure is shown. */
  reload(): Promise<void>;
  /** After a failure. */
  retry(): void;
  problem: ComponentChildren;
  done: ComponentChildren;
  /** The boxes that open over the board. */
  boxes: ComponentChildren;
}

/** `alongside` reads whatever else the screen needs, and never rejects. */
export function useBoard<T extends Kept>(kind: BoardKind<T>, alongside: () => Promise<void> = async () => {}): Board<T> {
  const [loaded, setLoaded] = useState<Loaded | 'loading' | 'failed'>('loading');
  const [message, setMessage] = useState<Message | null>(null);
  /** The one whose ⋯ box is open. */
  const [chosen, setChosen] = useState<T | null>(null);
  const [doomed, setDoomed] = useState<T | null>(null);
  /** The file he picked, and for whom. */
  const [picked, setPicked] = useState<{ record: T; file: File } | null>(null);
  const [pictures, setPictures] = useState<Map<string, Picture>>();
  const { urlOf, onBroken } = usePictureUrls(pictures);
  /** The entry to move the focus to, or the first button if it has no id or isn't there. */
  const [focus, setFocus] = useState<{ id?: string } | null>(null);
  const firstButton = useRef<HTMLButtonElement>(null);
  const pictureInput = useRef<HTMLInputElement>(null);
  const pictureFor = useRef<T | null>(null);

  // If they can't be read, what was last known stands, and the rest of the board carries on.
  const showPictures = () => readPictures().then(setPictures, () => setPictures((known) => known ?? new Map()));

  const refresh = async (): Promise<Loaded> => {
    // Nothing waits for these.
    void showPictures();
    const [latest] = await Promise.all([loadLatest(), alongside()]);
    setLoaded(latest);
    return latest;
  };
  const reload = () =>
    refresh().then(
      () => {},
      () => setLoaded('failed'),
    );
  const retry = () => {
    setLoaded('loading');
    void reload();
  };
  useEffect(() => void reload(), []);
  useOnReturn(() => void refresh().catch(() => {}));

  // Once only, so later changes don't jump back.
  useEffect(() => {
    if (!focus) return;
    (document.querySelector<HTMLElement>('[data-focus] a') ?? firstButton.current)?.focus();
    setFocus(null);
  }, [focus]);

  const listed = loaded === 'loading' ? [] : loaded === 'failed' ? kind.held() : kind.of(loaded);
  const isListed = (record: T, latest: Loaded) => kind.of(latest).some(({ id }) => id === record.id);
  const complain = (text: string) => setMessage({ kind: 'problem', text });
  const say = (warning: string | null) => (warning === null ? setMessage(null) : complain(warning));
  const sayGone = (record: T) => complain(`${kind.name(record)} isn't here any more. Nothing was changed.`);

  // Another window may have changed things since the list was read. If the database can't be read
  // now, a copy of what is on screen is far better than none.
  const post = async (shown: T) => {
    setMessage(null);
    const latest = await refresh().catch(() => null);
    const record = (latest ? kind.of(latest) : listed).find(({ id }) => id === shown.id);
    if (!record) return sayGone(shown);
    say(await kind.post(record, latest !== null && kind.isLatest(latest)));
  };

  const copy = async (shown: T) => {
    setMessage(null);
    let made: T;
    let whole: boolean;
    try {
      const original = kind.of(await refresh()).find(({ id }) => id === shown.id);
      if (!original) return sayGone(shown);
      made = kind.duplicate(original);
      const all = await readPictures().catch(() => null);
      const picture = all?.get(original.id);
      // Not `keep`: a copy that fails is simply not made.
      const saved = await saveWithPictures({ ...kind.contents(made), pictures: new Map(picture && [[made.id, picture]]) });
      whole = saved && all !== null;
    } catch {
      return complain("The copy couldn't be saved. Nothing was changed.");
    }
    await reload();
    if (!whole) complain("The copy was made, but its picture couldn't be copied.");
    // It may be far from the button that made it.
    setFocus({ id: made.id });
  };

  const remove = async (record: T) => {
    setMessage(null);
    const next = listed[listed.findIndex(({ id }) => id === record.id) + 1];
    try {
      await kind.strike(record.id);
    } catch {
      return complain(`${kind.name(record)} couldn't be deleted. Nothing was changed.`);
    }
    await reload();
    setFocus({ id: next?.id });
  };

  const pinUp = async (record: T, picture: Picture) => {
    setMessage(null);
    const latest = await refresh().catch(() => null);
    if (latest && !isListed(record, latest)) return sayGone(record);
    try {
      await savePicture(record.id, picture);
    } catch {
      return complain("The picture couldn't be saved. Nothing was changed.");
    }
    await showPictures();
  };
  const takeOff = async (record: T) => {
    setMessage(null);
    try {
      await removePicture(record.id);
    } catch {
      return complain("The picture couldn't be taken off. Nothing was changed.");
    }
    await showPictures();
  };

  const boxes = (
    <>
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
          if (file && pictureFor.current) setPicked({ record: pictureFor.current, file });
        }}
      />
      {chosen && (
        <PosterMenu
          name={kind.name(chosen)}
          record={chosen}
          words={kind.menu}
          hasPicture={pictures?.has(chosen.id) ?? false}
          onClose={() => setChosen(null)}
          actions={{
            onPicture: () => {
              pictureFor.current = chosen;
              pictureInput.current!.click();
            },
            onTakeOff: () => void takeOff(chosen),
            onDuplicate: () => void copy(chosen),
            onPost: () => void post(chosen),
            onDelete: () => setDoomed(chosen),
          }}
        />
      )}
      {picked && (
        <PictureDialog
          name={kind.name(picked.record)}
          file={picked.file}
          onPin={(picture) => void pinUp(picked.record, picture)}
          onClose={() => setPicked(null)}
        />
      )}
      {doomed && (
        <Dialog
          title={`Delete ${kind.name(doomed)}? This can't be undone unless you have a backup.`}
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
    </>
  );

  return {
    loaded, listed, pictures, urlOf, onBroken, onMore: setChosen, focusOn: focus?.id, firstButton,
    setMessage, say, refresh, reload, retry,
    problem: message?.kind === 'problem' && (
      <p class="alert" role="alert">
        {message.text}
      </p>
    ),
    done: (
      <p class="done" role="status">
        {message?.kind === 'done' && message.text}
      </p>
    ),
    boxes,
  };
}
