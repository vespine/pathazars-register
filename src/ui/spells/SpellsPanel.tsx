import { useState } from 'preact/hooks';
import type { Sheet, SheetCasting, SheetFeature, SheetSpell } from '../../rules/derive';
import type { Restored, Spell } from '../../rules/types';
import { backAfter, pickedText, shown, signed } from '../format';
import { FeatureUses, Uses } from '../Uses';
import { SpellLine } from './SpellLine';
import { SpellDialog } from './SpellText';
import { abilityName, howMany, levelName, originText } from './words';

type Numbers = Pick<SheetSpell, 'key' | 'ability' | 'dc' | 'attack'>;

const TITLE_ID = 'spells-title';

/** Whether there is a panel for his spells. */
export const hasSpells = ({ castings, spells }: Sheet): boolean => castings.length > 0 || spells.length > 0;

/** Takes him to the panel. */
export function goToSpells(): void {
  const title = document.getElementById(TITLE_ID);
  title?.focus({ preventScroll: true });
  title?.scrollIntoView?.({ block: 'start' });
}

/** Everything about spells that he needs in play. Shown only to those who have any. */
export function SpellsPanel(p: {
  sheet: Sheet;
  /** The features whose uses are here, and not beside the features. */
  counted: SheetFeature[];
  /** The armour worn is of a kind he isn't trained in. */
  untrainedArmor: boolean;
  onUse(key: string, used: number): void;
  onOpenChoice(key: string): void;
}) {
  const { castings, spells, book, ritualsFromBook, choices } = p.sheet;
  const [reading, setReading] = useState<{ spell: Spell; from?: SheetSpell } | null>(null);
  if (!hasSpells(p.sheet)) return null;

  const numbers = numbersFor(castings, spells);
  const slotLevels = castings.flatMap((c) => c.slots.map((s) => s.level));
  const levels = [...new Set([...slotLevels, ...spells.map((s) => s.spell.level)])].sort((a, b) => a - b);
  /** The lowest slot that casts spells of this level, when it has none of its own. */
  const slotFor = (level: number): number | undefined => {
    if (level === 0 || slotLevels.includes(level)) return undefined;
    const higher = slotLevels.filter((l) => l > level);
    return higher.length > 0 ? Math.min(...higher) : undefined;
  };
  const picks = choices.filter((a) => a.choice.kind === 'spell');

  return (
    <section class="panel spells" aria-labelledby={TITLE_ID}>
      <h2 id={TITLE_ID} tabIndex={-1}>
        Spells
      </h2>
      {p.untrainedArmor && <p class="notice">You can't cast spells in armour you aren't trained in.</p>}
      {numbers.map((n) => (
        <div class="casting" key={n.key}>
          {castings.length > 1 && <h3>{castings.find((c) => c.key === n.key)!.sourceName}</h3>}
          <p>
            Spell save DC <strong>{shown(n.dc)}</strong>
          </p>
          <p>
            Spell attack <strong>{signed(n.attack)}</strong>
          </p>
          <p class="note">{n.ability ? abilityName(n.ability) : 'The ability for these spells is still to choose.'}</p>
        </div>
      ))}
      {p.counted.length > 0 && (
        <div class="counted">
          {p.counted.map((f) => (
            <FeatureUses key={f.key} of={f} withValue onUse={p.onUse} />
          ))}
        </div>
      )}
      {picks.length > 0 && (
        <ul class="spell-choices">
          {picks.map((a) => (
            <li key={a.key}>
              <button type="button" onClick={() => p.onOpenChoice(a.key)}>
                {/* Marks on spells he has show nowhere else. */}
                <span>{a.choice.spells?.among === 'known' && a.chosen.length > 0 ? `${a.choice.label}: ${pickedText(a)}` : a.choice.label}</span>{' '}
                <small>{howMany(a)}</small>{' '}
                <span class="row-action">{a.count === 0 ? 'Look' : a.chosen.length > 0 ? 'Change' : 'Choose'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {levels.map((level) => (
        <div class="spell-level" role="group" aria-label={levelName(level)} key={level}>
          <div class="spell-level-head">
            <h3>{levelName(level)}</h3>
            {slotFor(level) !== undefined && <p class="note">Use a level {slotFor(level)} slot.</p>}
            {castings.flatMap(({ sourceName, restore, slots }) =>
              slots
                .filter((s) => s.level === level)
                .map(({ key: slotKey, max, used }) => {
                  const name = castings.length > 1 ? `${sourceName} level ${level} slot` : `Level ${level} slot`;
                  return (
                    <Slots
                      key={slotKey}
                      name={`${name}s`}
                      boxName={(n) => `${name} ${n} spent`}
                      visibleName={castings.length > 1}
                      max={max}
                      used={used}
                      shortRest={restore === 'short' ? 'all' : 0}
                      longRest="all"
                      onUse={(now) => p.onUse(slotKey, now)}
                    />
                  );
                }),
            )}
          </div>
          <ul class="spell-rows">
            {spells
              .filter((s) => s.spell.level === level)
              .map((s) => (
                <li key={s.key}>
                  <SpellRow spell={s.spell} always={s.always} onRead={() => setReading({ spell: s.spell, from: s })} />
                  {standsOut(s, numbers, spells) && <p class="note">{originText(s)}</p>}
                  <FreeCastings spell={s} onUse={p.onUse} />
                </li>
              ))}
          </ul>
        </div>
      ))}
      {book.length > 0 && (
        <details>
          <summary>
            In the spellbook, not prepared <small>{book.length}</small>
          </summary>
          {ritualsFromBook && book.some((s) => s.ritual) && (
            <p class="note">You can cast the ones marked Ritual from the book, as a ritual.</p>
          )}
          <ul class="spell-rows">
            {book.map((spell) => (
              <li key={spell.id}>
                <SpellRow spell={spell} level onRead={() => setReading({ spell })} />
              </li>
            ))}
          </ul>
        </details>
      )}
      {reading && (
        <SpellDialog spell={reading.spell} onClose={() => setReading(null)}>
          {reading.from && <p class="note">{originText(reading.from)}</p>}
        </SpellDialog>
      )}
    </section>
  );
}

/** Whether a spell needs its own numbers beside it, or a word on which of two it is. `numbers` are those shown for all. */
export const standsOut = (s: SheetSpell, numbers: Numbers[], spells: SheetSpell[]): boolean =>
  numbers.length !== 1 ||
  s.ability !== numbers[0]!.ability ||
  spells.some((other) => other !== s && other.spell.id === s.spell.id);

/** The numbers at the top. Without a class that casts, they are those of his spells if all have the same. */
export function numbersFor(castings: SheetCasting[], spells: SheetSpell[]): Numbers[] {
  if (castings.length > 0) return castings;
  const [first] = spells;
  return first && spells.every((s) => s.ability === first.ability) ? [first] : [];
}

const SpellRow = (p: { spell: Spell; level?: boolean; always?: boolean; onRead(): void }) => (
  <button type="button" class="row spell-row" onClick={p.onRead}>
    <SpellLine spell={p.spell} level={p.level} always={p.always} />
  </button>
);

interface SlotsProps {
  name: string;
  boxName(n: number): string;
  visibleName: boolean;
  max: number;
  used: number;
  shortRest: Restored;
  longRest: Restored;
  /** Goes before what gives them back. */
  note?: string;
  onUse(used: number): void;
}

function Slots(p: SlotsProps) {
  const { name, max, used, shortRest, longRest } = p;
  return (
    <div class={p.visibleName ? 'slots named' : 'slots'}>
      <Uses
        tracker={{ id: name, name, max, shortRest, longRest }}
        max={max}
        used={used}
        boxName={p.boxName}
        note={[p.note, backAfter(shortRest, longRest)].filter(Boolean).join(' ')}
        onUse={p.onUse}
      />
    </div>
  );
}

function FreeCastings({ spell: { spell, free, freeNote }, onUse }: { spell: SheetSpell; onUse(key: string, used: number): void }) {
  if (!free) return null;
  const limits = freeNote ? ` ${freeNote}` : '';
  if (free === 'atWill') return <p class="note">Cast it without a slot, as often as you like.{limits}</p>;
  if (free.max === null) return <p class="note">Casting it without a slot needs an ability score first.</p>;
  return (
    <Slots
      name={`${spell.name} without a slot`}
      boxName={(n) => `${spell.name} without a slot, ${n} spent`}
      visibleName={false}
      note={`Without a slot.${limits}`}
      max={free.max}
      used={free.used}
      shortRest={free.shortRest}
      longRest={free.longRest}
      onUse={(used) => onUse(free.key, used)}
    />
  );
}
