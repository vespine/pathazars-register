// Loading a backup file: the button, and the question asked when some of it is already here.

import { useRef, useState } from 'preact/hooks';
import { mergeImport, readBackup, sameHomebrew, type Contents } from '../character/backup';
import { saveAll } from '../storage/db';
import { Dialog } from './Dialog';
import { displayName, homebrewName, KIND_NAMES, lastChanged } from './format';
import { homebrewKeeper, onlyInMemory } from './heldHomebrew';
import type { Message } from './RollScreen';
import { forget, loadLatest } from './unsaved';

type OnClash = 'replace' | 'keepBoth';

/** Something that is both here and in the file, and not known to be the same. */
interface Pair {
  kind: string;
  name: string;
  here: { updatedAt: string };
  inFile: { updatedAt: string };
}

interface Clash {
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

function pairsOf(here: Contents, incoming: Contents): Pair[] {
  const characters = incoming.characters.flatMap((inFile) => {
    const match = here.characters.find((c) => c.id === inFile.id);
    return match ? [{ kind: 'Character', name: displayName(match), here: match, inFile }] : [];
  });
  const homebrew = incoming.homebrew.flatMap((inFile) => {
    const match = here.homebrew.find((h) => h.id === inFile.id);
    if (!match || sameHomebrew(match, inFile)) return [];
    return [{ kind: KIND_NAMES[match.kind], name: homebrewName(match), here: match, inFile }];
  });
  return [...characters, ...homebrew];
}

/** What to save. Homebrew that is the same here is left out, unless it is only here in memory. */
function toSave(here: Contents, incoming: Contents, onClash: OnClash, reserved: string[]): Contents {
  const { characters, homebrew } = mergeImport(here, incoming, onClash, reserved);
  const written = new Set(homebrew.map((h) => h.id));
  const unstored = here.homebrew.filter(
    (h) => onlyInMemory(h.id) && !written.has(h.id) && incoming.homebrew.some((i) => sameHomebrew(i, h)),
  );
  return { characters, homebrew: [...homebrew, ...unstored] };
}

/** Such as "1 character and 2 homebrew items loaded." */
function inWords({ characters, homebrew }: Contents): string {
  const count = (n: number, one: string, many: string) => (n === 0 ? [] : [`${n} ${n === 1 ? one : many}`]);
  const counts = [
    ...count(characters.length, 'character', 'characters'),
    ...count(homebrew.length, 'homebrew item', 'homebrew items'),
  ];
  if (counts.length === 0) return 'Everything in this file is already here. Nothing was changed.';
  return `${counts.join(' and ')} loaded.`;
}

export function RestoreButton(p: { onMessage(m: Message | null): void; reload(): Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [clash, setClash] = useState<Clash | null>(null);
  const problem = (text: string) => p.onMessage({ kind: 'problem', text });
  const failed = (error: unknown) => problem(error instanceof Unsafe ? UNSAFE : NOT_LOADED);

  const bringIn = async (incoming: Contents, onClash: OnClash) => {
    let records: Contents;
    try {
      const { here, reserved } = await lookHere(incoming);
      records = toSave(here, incoming, onClash, reserved);
      await saveAll(records);
    } catch (error) {
      return failed(error);
    }
    // What was held in memory for a replaced record must not cover the loaded one.
    for (const c of records.characters) forget(c.id);
    for (const h of records.homebrew) homebrewKeeper.forget(h.id);
    await p.reload();
    // Any deleted earlier may be saved again. A sheet does this for its own character. After the
    // reload, because an older read could still have reported the deletion until then.
    for (const h of records.homebrew) homebrewKeeper.revive(h.id);
    p.onMessage({ kind: 'done', text: inWords(records) });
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

/** Closing it any other way than the two answers changes nothing. */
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
            <button type="button" class="danger" onClick={answer('replace')}>
              Replace
            </button>
            <button type="button" class="primary" onClick={answer('keepBoth')}>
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
      <p>
        Replace overwrites the ones here with the ones in the file. Keep both leaves them as they are
        and adds the ones in the file as extras. If homebrew is replaced, characters here that use it
        will change to match.
      </p>
    </Dialog>
  );
}
