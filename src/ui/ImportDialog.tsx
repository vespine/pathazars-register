// Loading a backup file: the button, and the question asked when characters are already here.

import { useRef, useState } from 'preact/hooks';
import { mergeImport, readBackup } from '../character/backup';
import type { Character } from '../character/model';
import { saveMany } from '../storage/db';
import { Dialog } from './Dialog';
import { displayName, lastChanged } from './format';
import type { Message } from './RollScreen';
import { forget, loadLatest } from './unsaved';

type OnClash = 'replace' | 'keepBoth';

interface Pair {
  here: Character;
  inFile: Character;
}

interface Clash {
  incoming: Character[];
  /** Each character that is both here and in the file. */
  pairs: Pair[];
}

const NOT_SAVED = "The characters couldn't be saved. Nothing was changed.";

export function RestoreButton(p: { onMessage(m: Message | null): void; reload(): Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [clash, setClash] = useState<Clash | null>(null);
  const problem = (text: string) => p.onMessage({ kind: 'problem', text });

  /** Reads the database now, so nothing is judged by an old list. */
  const here = async () => {
    const { characters, unreadable } = await loadLatest();
    return { characters, reserved: unreadable.map((u) => u.id) };
  };

  const bringIn = async (incoming: Character[], onClash: OnClash) => {
    try {
      const { characters, reserved } = await here();
      const records = mergeImport(characters, incoming, onClash, reserved);
      await saveMany(records);
      // What was held in memory for a replaced character must not cover the loaded one.
      for (const c of records) forget(c.id);
    } catch {
      return problem(NOT_SAVED);
    }
    await p.reload();
    const n = incoming.length;
    p.onMessage({ kind: 'done', text: `${n} ${n === 1 ? 'character' : 'characters'} loaded.` });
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
    if (read.characters.length === 0) {
      return problem('This backup has no characters in it. Nothing was changed.');
    }
    let pairs: Pair[];
    try {
      const { characters } = await here();
      pairs = read.characters.flatMap((inFile) => {
        const match = characters.find((c) => c.id === inFile.id);
        return match ? [{ here: match, inFile }] : [];
      });
    } catch {
      return problem(NOT_SAVED);
    }
    if (pairs.length > 0) return setClash({ incoming: read.characters, pairs });
    // If one has turned up since, keeping both overwrites nothing.
    await bringIn(read.characters, 'keepBoth');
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
      title="Some of these characters are already here."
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
        {p.pairs.map(({ here, inFile }, i) => (
          <li key={i}>
            <strong>{displayName(here)}</strong>
            <p>Here: last changed {lastChanged(here)}</p>
            <p>In the file: last changed {lastChanged(inFile)}</p>
          </li>
        ))}
      </ul>
      <p>
        Replace overwrites the ones here with the ones in the file. Keep both leaves them as they are
        and adds the ones in the file as extra characters.
      </p>
    </Dialog>
  );
}
