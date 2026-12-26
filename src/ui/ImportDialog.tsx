// Loading a backup file: the button, and the question asked when some of it is already here.

import { useRef, useState } from 'preact/hooks';
import { findClashes, mergeImport, readBackup, sameRecord, type Contents, type OnClash } from '../character/backup';
import type { Character } from '../character/model';
import type { Homebrew } from '../homebrew/model';
import { noteLoaded, saveAll } from '../storage/db';
import { Dialog } from './Dialog';
import { displayName, homebrewName, KIND_NAMES, lastChanged } from './format';
import { homebrewKeeper, onlyInMemory } from './heldHomebrew';
import type { Message } from './RollScreen';
import { forget, loadLatest, unsaved } from './unsaved';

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
const UNSAFE =
  "This file has homebrew in it, and the homebrew already here couldn't be read, so loading it might write over some. Nothing was changed.";

class Unsafe extends Error {}

/** Reads the database now, so nothing is judged by an old list. */
async function lookHere(incoming: Contents): Promise<{ here: Contents; reserved: string[] }> {
  const { characters, unreadable, homebrew, unreadableHomebrew, homebrewFailed } = await loadLatest();
  if (homebrewFailed && incoming.homebrew.length > 0) throw new Unsafe();
  return { here: { characters, homebrew }, reserved: [...unreadable, ...unreadableHomebrew].map((u) => u.id) };
}

/** The clashes, as the question lists them. */
function pairsOf(here: Contents, incoming: Contents): Pair[] {
  const { characters, homebrew } = findClashes(here, incoming);
  return [
    ...characters.map((c) => ({ ...c, kind: 'Character', name: displayName(c.here) })),
    ...homebrew.map((c) => ({ ...c, kind: KIND_NAMES[c.here.kind], name: homebrewName(c.here) })),
  ];
}

/** What is in the file and is left as it is here, but is only in memory. */
function unstored<T extends Character | Homebrew>(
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
  const { characters, homebrew } = mergeImport(here, incoming, onClash, reserved);
  const c = unstored(here.characters, incoming.characters, characters, reserved, (id) => unsaved(id) !== undefined);
  const h = unstored(here.homebrew, incoming.homebrew, homebrew, reserved, onlyInMemory);
  const loaded: Contents = { characters: [...characters, ...c.same], homebrew: [...homebrew, ...h.same] };
  const kept: Contents =
    onClash === 'addMissing' ? { characters: c.differing, homebrew: h.differing } : { characters: [], homebrew: [] };
  return { loaded, kept };
}

/** Such as "1 character and 2 homebrew items loaded." `asked` is whether some of it differs from what is here. */
function inWords({ characters, homebrew }: Contents, asked: boolean): string {
  const count = (n: number, one: string, many: string) => (n === 0 ? [] : [`${n} ${n === 1 ? one : many}`]);
  const counts = [
    ...count(characters.length, 'character', 'characters'),
    ...count(homebrew.length, 'homebrew item', 'homebrew items'),
  ];
  if (counts.length === 0) {
    return asked
      ? 'Nothing in this file was missing here. Nothing was changed.'
      : 'Everything in this file is already here. Nothing was changed.';
  }
  return `${counts.join(' and ')} loaded.`;
}

export function RestoreButton(p: { onMessage(m: Message | null): void; reload(): Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [clash, setClash] = useState<Question | null>(null);
  const problem = (text: string) => p.onMessage({ kind: 'problem', text });
  const failed = (error: unknown) => problem(error instanceof Unsafe ? UNSAFE : NOT_LOADED);

  const bringIn = async (incoming: Contents, onClash: OnClash) => {
    let loaded: Contents;
    let records: Contents;
    try {
      const { here, reserved } = await lookHere(incoming);
      const saving = toSave(here, incoming, onClash, reserved);
      loaded = saving.loaded;
      records = {
        characters: [...loaded.characters, ...saving.kept.characters],
        homebrew: [...loaded.homebrew, ...saving.kept.homebrew],
      };
      await saveAll(records);
    } catch (error) {
      return failed(error);
    }
    // It is stored now. What was held in memory for a replaced record must not cover the loaded one.
    for (const c of records.characters) forget(c.id);
    for (const h of records.homebrew) homebrewKeeper.forget(h.id);
    // They keep their own dates, so the backup reminder has to be told. If that fails, they are loaded all the same.
    const ids = [...loaded.characters, ...loaded.homebrew].map(({ id }) => id);
    if (ids.length > 0) await noteLoaded(ids).catch(() => {});
    await p.reload();
    // Any deleted earlier may be saved again. A sheet does this for its own character. After the
    // reload, because an older read could still have reported the deletion until then.
    for (const h of records.homebrew) homebrewKeeper.revive(h.id);
    p.onMessage({ kind: 'done', text: inWords(loaded, onClash === 'addMissing') });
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
    const { characters, homebrew } = read;
    const incoming = { characters, homebrew };
    if (characters.length + homebrew.length === 0) {
      return problem('This backup is empty. Nothing was changed.');
    }
    let pairs: Pair[];
    try {
      pairs = pairsOf((await lookHere(incoming)).here, incoming);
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
      {p.pairs.some(({ kind }) => kind !== 'Character') && (
        <p>If homebrew is replaced, characters here that use it will change to match.</p>
      )}
      <p>Keep both leaves the ones here as they are, and adds the ones in the file as extras.</p>
    </Dialog>
  );
}
