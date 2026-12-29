import { useState } from 'preact/hooks';
import type { Spell } from '../../rules/types';
import { useLibrary } from '../LibraryContext';
import { SpellDialog } from './SpellText';

/** Those of these spells that there are, each once, in this order. */
export const spellsById = (ids: string[], all: Spell[]): Spell[] =>
  [...new Set(ids)].flatMap((id) => all.find((s) => s.id === id) ?? []);

/** A button for each spell, which opens it to read. */
export function ReadSpells({ ids }: { ids: string[] }) {
  const library = useLibrary();
  const [reading, setReading] = useState<Spell | null>(null);
  const spells = spellsById(ids, library.spells);
  if (spells.length === 0) return null;
  return (
    <div class="read-spells">
      {spells.map((s) => (
        <button key={s.id} type="button" onClick={() => setReading(s)}>
          Read {s.name}
        </button>
      ))}
      {reading && <SpellDialog spell={reading} onClose={() => setReading(null)} />}
    </div>
  );
}
