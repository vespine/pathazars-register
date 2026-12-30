// Loading a backup file: the button, and the question asked when some of it is already here.

import { useRef, useState } from 'preact/hooks';
import { findClashes, mergeImport, readBackup, sameRecord, type Clash, type Contents, type OnClash } from '../character/backup';
import type { Character } from '../character/model';
import type { Picture } from '../character/picture';
import type { Homebrew } from '../homebrew/model';
import { monsterName, type Monster } from '../monsters/model';
import { noteLoaded, readPictures } from '../storage/db';
import { Dialog } from './Dialog';
import { displayName, homebrewName, KIND_NAMES, lastChanged } from './format';
import { homebrewKeeper, onlyInMemory } from './heldHomebrew';
import { saveWithPictures } from './pictures/saveWithPictures';
import type { Message } from './home/useBoard';
import { forget, loadLatest, monsterKeeper, unsaved } from './unsaved';

/** One line of the question. */
interface Pair {
  kind: string;
  name: string;
  here: { updatedAt: string };
  inFile: { updatedAt: string };
}

interface Question {
  incoming: Contents;
  pairs: Pair[];
}

const NOT_LOADED = "The backup couldn't be loaded. Nothing was changed.";
const unsafe = (what: 'homebrew' | 'monsters') =>
  `This file has ${what} in it, and the ${what} already here couldn't be read, so loading it might write over some. Nothing was changed.`;
const PICTURES_NOT_LOADED = "The pictures in this file couldn't be loaded.";

/** Its message is for him. */
class Unsafe extends Error {}

interface Look {
  here: Contents;
  reserved: string[];
  /** What the file has, without its pictures if those here can't be read, as they might write over some. */
  incoming: Contents;
  picturesLeftOut: boolean;
}

/** Reads the database now, so nothing is judged by an old list. */
async function lookHere(incoming: Contents): Promise<Look> {
  const {
    characters, unreadable, homebrew, unreadableHomebrew, homebrewFailed, monsters, unreadableMonsters, monstersFailed,
  } = await loadLatest();
  if (homebrewFailed && incoming.homebrew.length > 0) throw new Unsafe(unsafe('homebrew'));
  if (monstersFailed && incoming.monsters.length > 0) throw new Unsafe(unsafe('monsters'));
  const pictures = await readPictures().catch(() => null);
  const picturesLeftOut = !pictures && incoming.pictures.size > 0;
  return {
    here: { characters, homebrew, monsters, pictures: pictures ?? new Map() },
    reserved: [...unreadable, ...unreadableHomebrew, ...unreadableMonsters].map((u) => u.id),
    incoming: picturesLeftOut ? { ...incoming, pictures: new Map() } : incoming,
    picturesLeftOut,
  };
}

/** The later date of the character or monster and its picture, as either may be what differs. */
const withPicture = (c: Character | Monster, pictures: Map<string, Picture>) => ({
  updatedAt: [c.updatedAt, pictures.get(c.id)?.updatedAt ?? ''].sort().at(-1)!,
});

/** The clashes, as the question lists them. */
function pairsOf(here: Contents, incoming: Contents): Pair[] {
  const { characters, monsters, homebrew } = findClashes(here, incoming);
  const dates = (c: Clash<Character | Monster>) => ({
    here: withPicture(c.here, here.pictures),
    inFile: withPicture(c.inFile, incoming.pictures),
  });
  return [
    ...characters.map((c) => ({ kind: 'Character', name: displayName(c.here), ...dates(c) })),
    ...monsters.map((c) => ({ kind: 'Monster', name: monsterName(c.here), ...dates(c) })),
    ...homebrew.map((c) => ({ ...c, kind: KIND_NAMES[c.here.kind], name: homebrewName(c.here) })),
  ];
}

/** What is in the file and is left as it is here, but is only in memory. */
function unstored<T extends Character | Homebrew | Monster>(
  here: T[], incoming: T[], written: T[], reserved: string[], inMemory: (id: string) => boolean,
) {
  // Never over a stored record that cannot be opened.
  const taken = new Set([...reserved, ...written.map(({ id }) => id)]);
  const left = here.filter(({ id }) => inMemory(id) && !taken.has(id) && incoming.some((i) => i.id === id));
  const same = left.filter((r) => incoming.some((i) => sameRecord(i, r)));
  return { same, differing: left.filter((r) => !same.includes(r)) };
}

/**
 * What to save. `loaded` is what the file brings, with anything the same that was only in memory. `kept`
 * is his own version of what the file has differently, if that was only in memory: he has been told
 * that it stays, so it must not be gone when the app closes.
 */
function toSave(here: Contents, incoming: Contents, onClash: OnClash, reserved: string[]) {
  const { characters, homebrew, monsters, pictures } = mergeImport(here, incoming, onClash, reserved);
  const c = unstored(here.characters, incoming.characters, characters, reserved, (id) => unsaved(id) !== undefined);
  const h = unstored(here.homebrew, incoming.homebrew, homebrew, reserved, onlyInMemory);
  const inMemory = (id: string) => monsterKeeper.unsaved(id) !== undefined;
  const m = unstored(here.monsters, incoming.monsters, monsters, reserved, inMemory);
  const loaded: Contents = {
    characters: [...characters, ...c.same], homebrew: [...homebrew, ...h.same], monsters: [...monsters, ...m.same], pictures,
  };
  const kept = onClash === 'addMissing'
    ? { characters: c.differing, homebrew: h.differing, monsters: m.differing }
    : { characters: [], homebrew: [], monsters: [] };
  return { loaded, kept };
}

/** Such as "1 character, 2 homebrew items and 1 picture loaded.", or '' if nothing was. */
function inWords({ characters, homebrew, monsters, pictures }: Contents): string {
  const count = (n: number, one: string, many: string) => (n === 0 ? [] : [`${n} ${n === 1 ? one : many}`]);
  const counts = [
    ...count(characters.length, 'character', 'characters'),
    ...count(monsters.length, 'monster', 'monsters'),
    ...count(homebrew.length, 'homebrew item', 'homebrew items'),
    ...count(pictures.size, 'picture', 'pictures'),
  ];
  const last = counts.pop();
  if (last === undefined) return '';
  return `${counts.length === 0 ? last : `${counts.join(', ')} and ${last}`} loaded.`;
}

/** What to say once it is done. `asked` is whether some of it differs from what is here. */
function outcome(loaded: Contents, asked: boolean, picturesFailed: boolean): Message {
  const said = inWords(loaded);
  if (picturesFailed) {
    return { kind: 'problem', text: said ? `${said} ${PICTURES_NOT_LOADED}` : `${PICTURES_NOT_LOADED} Nothing was changed.` };
  }
  const nothing = asked ? 'Nothing in this file was missing here.' : 'Everything in this file is already here.';
  return { kind: 'done', text: said || `${nothing} Nothing was changed.` };
}

export function RestoreButton(p: { onMessage(m: Message | null): void; reload(): Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [clash, setClash] = useState<Question | null>(null);
  const problem = (text: string) => p.onMessage({ kind: 'problem', text });
  const failed = (error: unknown) => problem(error instanceof Unsafe ? error.message : NOT_LOADED);

  const bringIn = async (file: Contents, onClash: OnClash) => {
    let loaded: Contents;
    let records: Contents;
    let picturesFailed: boolean;
    try {
      const { here, reserved, incoming, picturesLeftOut } = await lookHere(file);
      const saving = toSave(here, incoming, onClash, reserved);
      loaded = saving.loaded;
      records = {
        characters: [...loaded.characters, ...saving.kept.characters],
        homebrew: [...loaded.homebrew, ...saving.kept.homebrew],
        monsters: [...loaded.monsters, ...saving.kept.monsters],
        pictures: loaded.pictures,
      };
      const saved = await saveWithPictures(records);
      if (!saved) loaded = { ...loaded, pictures: new Map() };
      picturesFailed = picturesLeftOut || !saved;
    } catch (error) {
      return failed(error);
    }
    // It is stored now. What was held in memory for a replaced record must not cover the loaded one.
    for (const c of records.characters) forget(c.id);
    for (const h of records.homebrew) homebrewKeeper.forget(h.id);
    for (const m of records.monsters) monsterKeeper.forget(m.id);
    // They keep their own dates, so the backup reminder has to be told. If that fails, they are loaded all the same.
    const ids = [...[...loaded.characters, ...loaded.homebrew, ...loaded.monsters].map(({ id }) => id), ...loaded.pictures.keys()];
    if (ids.length > 0) await noteLoaded(ids).catch(() => {});
    await p.reload();
    // Any deleted earlier may be saved again. A sheet does this for its own character. After the
    // reload, because an older read could still have reported the deletion until then.
    for (const h of records.homebrew) homebrewKeeper.revive(h.id);
    for (const m of records.monsters) monsterKeeper.revive(m.id);
    p.onMessage(outcome(loaded, onClash === 'addMissing', picturesFailed));
  };

  const choose = async (file: File) => {
    p.onMessage(null);
    let text: string;
    try {
      text = await file.text();
    } catch {
      return problem("That file couldn't be read. Nothing was changed.");
    }
    const read = readBackup(text);
    if (!read.ok) return problem(read.message);
    const { characters, homebrew, monsters, pictures } = read;
    const incoming = { characters, homebrew, monsters, pictures };
    if (characters.length + homebrew.length + monsters.length === 0) {
      return problem('This backup is empty. Nothing was changed.');
    }
    let pairs: Pair[];
    try {
      const look = await lookHere(incoming);
      pairs = pairsOf(look.here, look.incoming);
    } catch (error) {
      return failed(error);
    }
    if (pairs.length > 0) return setClash({ incoming, pairs });
    // If one has turned up since, keeping both overwrites nothing.
    await bringIn(incoming, 'keepBoth');
  };

  return (
    <>
      <button type="button" onClick={() => input.current!.click()}>
        Load a copy (restore)
      </button>
      {/* No `accept`: Android can grey out good files. readBackup decides. */}
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Backup file"
        onChange={(e) => {
          const picker = e.currentTarget;
          const file = picker.files?.[0];
          // So that the same file can be picked again.
          picker.value = '';
          if (file) void choose(file);
        }}
      />
      {clash && (
        <ImportDialog
          pairs={clash.pairs}
          onAnswer={(onClash) => void bringIn(clash.incoming, onClash)}
          onClose={() => setClash(null)}
        />
      )}
    </>
  );
}

/** Closing it any other way than the three answers changes nothing. */
function ImportDialog(p: { pairs: Pair[]; onAnswer(onClash: OnClash): void; onClose(): void }) {
  return (
    <Dialog
      title="Some of these are already here."
      onClose={p.onClose}
      buttons={(close) => {
        const answer = (onClash: OnClash) => () => {
          p.onAnswer(onClash);
          close();
        };
        return (
          <>
            <button type="button" onClick={close}>
              Cancel
            </button>
            <button type="button" class="primary" onClick={answer('addMissing')}>
              Add only what's missing
            </button>
            <button type="button" class="danger" onClick={answer('replace')}>
              Replace
            </button>
            <button type="button" onClick={answer('keepBoth')}>
              Keep both
            </button>
          </>
        );
      }}
    >
      <ul class="clashes">
        {p.pairs.map(({ kind, name, here, inFile }, i) => (
          <li key={i}>
            <p class="clash-name">
              {kind}: <strong>{name}</strong>
            </p>
            <p>Here: last changed {lastChanged(here)}</p>
            <p>In the file: last changed {lastChanged(inFile)}</p>
          </li>
        ))}
      </ul>
      <p>Add only what's missing leaves everything already here as it is, and brings in the rest.</p>
      <p>Replace overwrites the ones here, and undoes anything done to them since the file was made.</p>
      {p.pairs.some(({ kind }) => kind !== 'Character' && kind !== 'Monster') && (
        <p>If homebrew is replaced, characters here that use it will change to match.</p>
      )}
      <p>Keep both leaves the ones here as they are, and adds the ones in the file as extras.</p>
    </Dialog>
  );
}
