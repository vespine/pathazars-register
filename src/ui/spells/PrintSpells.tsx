import type { ComponentChildren } from 'preact';
import { useContext } from 'preact/hooks';
import type { ActiveChoice, Sheet, SheetCasting, SheetSpell } from '../../rules/derive';
import { inOrder } from '../../rules/spells';
import type { Spell } from '../../rules/types';
import { OnlyNumbers } from '../boxes';
import { backAfter, hasBoxes, signed, stillToChoose } from '../format';
import { useLibrary } from '../LibraryContext';
import { Blank, Stat, TickBoxes, Unmade, WriteCount } from '../printParts';
import { numbersFor, standsOut } from './SpellsPanel';
import { spellsById } from './ReadSpells';
import { SpellText } from './SpellText';
import { abilityName, originText } from './words';

/** Whether there are descriptions to print. */
export const hasSpellTexts = ({ spells, book, features }: Sheet): boolean =>
  spells.length + book.length > 0 || features.some((f) => f.feature.spellsToRead?.length);

/** The paper page for spells. */
export function PrintSpells({ sheet, describe, ownSheet }: {
  sheet: Sheet;
  /** Prints the full text of each. */
  describe: boolean;
  /** Starts a new sheet for someone with spell slots. The few spells of anyone else follow on. */
  ownSheet: boolean;
}) {
  const { castings, spells, choices } = sheet;
  const book = [...sheet.book].sort(inOrder);
  const unmade = choices.filter((a) => a.choice.kind === 'spell' && stillToChoose(a));
  const library = useLibrary();
  const texts = describe ? textsOf(sheet, library.spells) : [];
  if (castings.length + spells.length + book.length + unmade.length + texts.length === 0) return null;

  const numbers = numbersFor(castings, spells);

  const marks = marksOf(choices);

  return (
    <section class={ownSheet && castings.some((c) => c.slots.length > 0) ? 'print-spells print-own-sheet' : 'print-spells'}>
      <h2>Spells</h2>
      <div class="print-castings">
        {numbers.map((n) => (
          <div class="print-casting" key={n.key}>
            {castings.length > 1 && <h3>{castings.find((c) => c.key === n.key)!.sourceName}</h3>}
            <Stat label="Spell save DC" value={n.dc} />
            <Stat label="Spell attack" value={n.attack === null ? null : signed(n.attack)} />
            <p>{n.ability ? abilityName(n.ability) : 'The ability for these spells is still to choose.'}</p>
          </div>
        ))}
      </div>
      {castings.map((c) => (
        <Slots key={c.key} casting={c} title={castings.length > 1 ? `${c.sourceName} spell slots` : 'Spell slots'} />
      ))}
      {spells.length + book.length > 0 && (
        <p class="print-key">C Concentration, R Ritual{spells.some((s) => s.always) && ', A always prepared'}</p>
      )}
      {spells.length > 0 && (
        <SpellTable>
          {spells.map((s, i) => (
            <SpellRow key={s.key} spell={s.spell} above={spells[i - 1]?.spell} always={s.always}>
              {marks.has(s.spell.id) && <small>{[...marks.get(s.spell.id)!].join(', ')}</small>}
              {standsOut(s, numbers, spells) && <small>{originText(s)}</small>}
              <Free spell={s} />
            </SpellRow>
          ))}
        </SpellTable>
      )}
      {book.length > 0 && (
        <>
          <h3>In the spellbook, not prepared</h3>
          <SpellTable>
            {book.map((spell, i) => (
              <SpellRow key={spell.id} spell={spell} above={book[i - 1]} />
            ))}
          </SpellTable>
        </>
      )}
      {unmade.length > 0 && (
        <div class="print-spells-unmade">
          <h3>Still to choose</h3>
          {unmade.map((a) => (
            <Unmade key={a.key} choice={a} text={`${a.choice.label}: ${a.count - a.chosen.length} more`} />
          ))}
        </div>
      )}
      {texts.length > 0 && <Descriptions texts={texts} />}
    </section>
  );
}

/** What he has picked each spell he knows for, such as "Agonizing Blast", by the spell's id. */
function marksOf(choices: ActiveChoice[]): Map<string, Set<string>> {
  const marks = new Map<string, Set<string>>();
  for (const { key, choice, chosen } of choices) {
    if (choice.spells?.among !== 'known') continue;
    // A choice inside an option has a key like 'choice/option/its own'.
    const [outer, option] = key.split('/');
    const from = option && choices.find((a) => a.key === outer)?.choice.options.find((o) => o.id === option);
    for (const id of chosen) marks.set(id, (marks.get(id) ?? new Set()).add(from ? from.name : choice.label));
  }
  return marks;
}

function Slots({ casting: { slots, restore }, title }: { casting: SheetCasting; title: string }) {
  if (slots.length === 0) return null;
  return (
    <div class="print-slots">
      <h3>
        {title} <small>{backAfter(restore === 'short' ? 'all' : 0, 'all')}</small>
      </h3>
      <div class="print-slot-grid">
        {slots.map(({ key, level, max }) => (
          <div class="print-slot" key={key}>
            <strong>Level {level}</strong>
            <Boxes max={max} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Boxes, or a line to write on where there would be too many or their number isn't known yet. */
const Boxes = ({ max }: { max: number | null }) =>
  !useContext(OnlyNumbers) && hasBoxes({}, max) ? <TickBoxes count={max} /> : <WriteCount of={max ?? <Blank />} />;

const SpellTable = ({ children }: { children: ComponentChildren }) => (
  <table class="print-spell-table">
    <thead>
      <tr>
        <th scope="col">Level</th>
        <th scope="col">Spell</th>
        <th scope="col">Casting time</th>
        <th scope="col">Range</th>
        <th scope="col">Components</th>
        <th />
      </tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
);

function SpellRow(p: { spell: Spell; above: Spell | undefined; always?: boolean; children?: ComponentChildren }) {
  const { spell, above } = p;
  const marks = [...(spell.concentration ? ['C'] : []), ...(spell.ritual ? ['R'] : []), ...(p.always ? ['A'] : [])];
  return (
    <tr class={above && above.level !== spell.level ? 'print-new-level' : undefined}>
      <td>{spell.level === 0 ? 'Cantrip' : spell.level}</td>
      <td>
        <strong>{spell.name}</strong>
        {p.children}
      </td>
      <td>{spell.time}</td>
      <td>{spell.range}</td>
      <td>{spell.components}</td>
      <td class="print-marks">{marks.join(' ')}</td>
    </tr>
  );
}

function Free({ spell: { free } }: { spell: SheetSpell }) {
  if (!free) return null;
  if (free === 'atWill') return <small>Cast it without a slot, as often as you like.</small>;
  return (
    <span class="print-free">
      <small>Without a slot. </small>
      <Boxes max={free.max} />
      <small>{backAfter(free.shortRest, free.longRest)}</small>
    </span>
  );
}

interface Described {
  spell: Spell;
  /** The feature that names it, when he doesn't have the spell himself. */
  namedIn?: string;
}

/** His spells, then those that his features name. Each spell once, even if he has it from two places. */
function textsOf({ spells, book, features }: Sheet, all: Spell[]): Described[] {
  const texts = new Map<string, Described>();
  const add = (d: Described) => void (texts.has(d.spell.id) || texts.set(d.spell.id, d));
  for (const spell of [...spells.map((s) => s.spell), ...[...book].sort(inOrder)]) add({ spell });
  for (const { feature } of features) {
    for (const spell of spellsById(feature.spellsToRead ?? [], all)) add({ spell, namedIn: feature.name });
  }
  return [...texts.values()];
}

const Descriptions = ({ texts }: { texts: Described[] }) => (
  <div class="print-spell-texts">
    <h3 class="print-spell-texts-title">Spell descriptions</h3>
    <div class="print-feature-columns">
      {texts.map(({ spell, namedIn }) => (
        <section key={spell.id}>
          <h4>
            {spell.name}
            {namedIn && <> <small>for {namedIn}</small></>}
          </h4>
          <SpellText spell={spell} />
        </section>
      ))}
    </div>
  </div>
);
