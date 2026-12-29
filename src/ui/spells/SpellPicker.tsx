import { useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ActiveChoice, SheetSpell } from '../../rules/derive';
import type { Spell } from '../../rules/types';
import { Dialog } from '../Dialog';
import { runsShortText, whyOff } from '../format';
import { useLibrary } from '../LibraryContext';
import { SpellLine } from './SpellLine';
import { SpellDialog } from './SpellText';
import { aboutList, emptyList } from './listWords';
import { tooFewFit } from './marks';
import { howMany, levelName, nameHas } from './words';

/** The rows drawn at first, and added each time. More would make it slow to open. */
const ROWS = 60;

/** Picks spells from a list that can be searched. */
export function SpellPicker(p: {
  active: ActiveChoice;
  /** The character's. */
  level: number;
  /** Those he has. */
  spells: SheetSpell[];
  /** All that he has to make, as a list may be about another. */
  choices: ActiveChoice[];
  onChange(chosen: string[]): void;
  onClose(): void;
}) {
  const { choice, chosen, count, unavailable } = p.active;
  const library = useLibrary();
  const [query, setQuery] = useState('');
  const [spellLevel, setSpellLevel] = useState<number | null>(null);
  const [rows, setRows] = useState(ROWS);
  const [reading, setReading] = useState<Spell | null>(null);
  // Only as it opens, so that no row moves under his finger.
  const [first] = useState(chosen);
  const searchId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const firstNew = useRef<number | null>(null);

  const offered = useMemo(() => {
    const byId = new Map(library.spells.map((s) => [s.id, s]));
    const all = choice.options.flatMap((option) => {
      const spell = byId.get(option.id);
      return spell ? [{ option, spell }] : [];
    });
    return [...all.filter((o) => first.includes(o.option.id)), ...all.filter((o) => !first.includes(o.option.id))];
  }, [library, choice.options, first]);
  const levels = [...new Set(offered.map((o) => o.spell.level))].sort((a, b) => a - b);

  const found = offered.filter(
    ({ spell }) => (spellLevel === null || spell.level === spellLevel) && nameHas(spell.name, query),
  );

  // A new list starts from its top.
  useLayoutEffect(() => {
    setRows(ROWS);
    listRef.current!.parentElement!.scrollTop = 0;
  }, [query, spellLevel]);

  const showMore = () => {
    // With no more to show, the button goes, and the focus with it.
    if (rows + ROWS >= found.length) firstNew.current = rows;
    setRows(rows + ROWS);
  };
  useLayoutEffect(() => {
    if (firstNew.current === null) return;
    const row = listRef.current!.querySelectorAll('.spell-option')[firstNew.current];
    row?.querySelector<HTMLElement>('input:enabled, button')?.focus();
    firstNew.current = null;
  }, [rows]);

  const full = chosen.length >= count;
  const about = offered.length > 0 ? aboutList(p.active, p.choices) : choice.note;
  // With none to pick, the count says so.
  const short = count > 0 ? runsShortText(p.active) : undefined;
  const tooFew = offered.length > 0 ? tooFewFit(p.active, p.choices) : undefined;
  // An always prepared pick takes over from an ordinary one, which can then be of another spell.
  const ordinary = p.choices.filter(({ choice: c }) => c.kind === 'spell' && !c.always && !c.book && c.spells?.among !== 'known');
  const freed = choice.always ? ordinary.flatMap((a) => a.chosen) : [];
  return (
    <>
      <Dialog
        title={choice.label}
        onClose={p.onClose}
        head={
          <div class="spell-finder">
            <label class="visually-hidden" for={searchId}>
              Search by name
            </label>
            <input
              id={searchId}
              type="search"
              placeholder="Search by name"
              autocomplete="off"
              enterkeyhint="search"
              value={query}
              onInput={(e) => setQuery(e.currentTarget.value)}
              // Enter puts the keyboard away.
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
            {levels.length > 1 && (
              <div class="spell-levels" role="group" aria-label="Spell level">
                {[null, ...levels].map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-label={l === null ? undefined : levelName(l)}
                    aria-pressed={spellLevel === l}
                    onClick={() => setSpellLevel(l)}
                  >
                    {l === null ? 'All' : l === 0 ? 'Cantrips' : l}
                  </button>
                ))}
              </div>
            )}
          </div>
        }
        buttons={(close) => (
          <>
            <p class="picked-count" aria-live="polite">
              <strong>{howMany(p.active)}</strong>
              {full && chosen.length > 0 && '. Take one back to swap it.'}
            </p>
            <button type="button" class="primary" onClick={close}>
              Done
            </button>
          </>
        )}
      >
        <div class="spell-options" ref={listRef}>
          {about && <p class="note">{about}</p>}
          {short && <p class="note">{short}</p>}
          {tooFew && <p class="note">{tooFew}</p>}
          {offered.length === 0 && <p>{emptyList(p.active, p.choices)}</p>}
          {offered.length > 0 && found.length === 0 && (
            <p>
              No spell {spellLevel === null ? 'here' : 'of this level'} has that in its name.
              {choice.spells?.among === 'book' && ' Only spells in your spellbook show here.'}
            </p>
          )}
          {found.slice(0, rows).map(({ option, spell }) => {
            const ticked = chosen.includes(spell.id);
            const off = unavailable.includes(spell.id) ? whyOff(option, p.active, p.level) : undefined;
            return (
              <div class="spell-option" key={spell.id}>
                <label class="option">
                  <input
                    type="checkbox"
                    checked={ticked}
                    disabled={off !== undefined || (!ticked && full)}
                    onChange={() => p.onChange(ticked ? chosen.filter((id) => id !== spell.id) : [...chosen, spell.id])}
                  />
                  <SpellLine spell={spell} level>
                    {off && <small>{off}</small>}
                    {freed.includes(spell.id) && (
                      <small>{spell.level === 0 ? 'Known' : 'Prepared'} already. Picking it here frees a place.</small>
                    )}
                  </SpellLine>
                </label>
                <button type="button" aria-label={`Read ${spell.name}`} onClick={() => setReading(spell)}>
                  Read
                </button>
              </div>
            );
          })}
          {found.length > rows && (
            <button type="button" class="show-more" onClick={showMore}>
              Show more
            </button>
          )}
        </div>
      </Dialog>
      {reading && <SpellDialog spell={reading} onClose={() => setReading(null)} />}
    </>
  );
}
