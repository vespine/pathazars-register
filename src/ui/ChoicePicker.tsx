import { Fragment, type ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { maxEach } from '../rules/choices';
import { MAX_SCORE, type ActiveChoice, type SheetSpell } from '../rules/derive';
import type { Choice, Feature, Option, Subclass } from '../rules/types';
import { Dialog } from './Dialog';
import { foldLong, type Folded } from './foldLong';
import { copiesOf, runsShortText, whyOff } from './format';
import { useLibrary } from './LibraryContext';
import { MakeYourOwn } from './MakeYourOwn';
import { ReadSpells, spellsById } from './spells/ReadSpells';
import { mostOfUse } from './spells/marks';
import { SpellPicker } from './spells/SpellPicker';
import { howMany } from './spells/words';

interface PickProps {
  active: ActiveChoice;
  /** The character's. */
  level: number;
  onChange(chosen: string[]): void;
  /** He says that he wants none, where he can only have one. */
  onNone(): void;
  /** How many times an option can be of use, if that is less than it can be picked, and what to say then. */
  mostOfUse?(option: Option): { most: number; why: string } | undefined;
}

export function ChoicePicker(p: PickProps & { spells: SheetSpell[]; choices: ActiveChoice[]; onClose(): void }) {
  return p.active.choice.kind === 'spell' ? <SpellPicker {...p} /> : <OptionPicker {...p} />;
}

/** With what each subclass is. Only the picker says so: text on the choice itself would be on the sheet too. */
const withDescriptions = (active: ActiveChoice, subclasses: Subclass[]): ActiveChoice => ({
  ...active,
  choice: {
    ...active.choice,
    options: active.choice.options.map((o) => ({ ...o, text: subclasses.find((s) => s.id === o.id)?.description?.trim() })),
  },
});

function OptionPicker(p: PickProps & { spells: SheetSpell[]; choices: ActiveChoice[]; onClose(): void }) {
  const library = useLibrary();
  const active = p.active.choice.kind === 'subclass' ? withDescriptions(p.active, library.subclasses) : p.active;
  const { choice, count, chosen } = active;
  const left = count - chosen.length;
  const isBoost = choice.kind === 'abilityBoost';
  const short = runsShortText(active);
  const several = !isBoost && count !== 1;
  const Options = isBoost ? BoostOptions : several ? SeveralOptions : SingleOptions;
  return (
    <Dialog
      title={choice.label}
      onClose={p.onClose}
      buttons={(close) => (
        <>
          {/* A long list scrolls the top out of view. */}
          {several && count > 0 && (
            <p class="picked-count" aria-live="polite">
              <strong>{howMany(active)}</strong>
              {left <= 0 && '. Take one back to swap it.'}
            </p>
          )}
          <button type="button" class="primary" onClick={close}>
            Done
          </button>
        </>
      )}
    >
      <p aria-live={several ? undefined : 'polite'}>
        {count === 0 ? (
          short
        ) : (
          <>
            {isBoost ? `${count} ${count === 1 ? 'point' : 'points'} to share out.` : `Choose ${count}.`}{' '}
            {!several && (left > 0 ? `${left} left.` : count === 1 ? 'Done, but you can change it.' : 'All done. Take one back to swap it.')}
          </>
        )}
      </p>
      {count > 0 && short && <p class="note">{short}</p>}
      {choice.note && <p class="note">{choice.note}</p>}
      {/* Its options are the character's own skills, which may be too few as yet. */}
      {choice.kind === 'expertise' && !short && choice.options.length < count && (
        <p>Choose your skills first. Expertise goes on skills you already have.</p>
      )}
      {choice.kind === 'subclass' && choice.options.length === 0 && <p>This class has no subclasses yet.</p>}
      <Options
        active={active}
        level={p.level}
        onChange={p.onChange}
        onNone={p.onNone}
        mostOfUse={(o) => mostOfUse(o, active, p.level, p.spells, p.choices, library)}
      />
      {choice.kind === 'subclass' && <MakeYourOwn what="subclass" />}
    </Dialog>
  );
}

/** The part of an option's text that is folded away. It is outside the label, so that opening it picks nothing. */
function ReadMore({ name, rest }: { name: string; rest: string | undefined }) {
  if (!rest) return null;
  return (
    <details class="option-more">
      <summary>
        Read more<span class="visually-hidden">: {name}</span>
      </summary>
      <p>{rest}</p>
    </details>
  );
}

interface TextProps {
  option: Option;
  off: string | undefined;
}

const AboutOption = ({ option, off }: TextProps) => (
  <>
    {option.text && <small>{option.text}</small>}
    {off && <small>{off}</small>}
  </>
);

const OptionText = (p: TextProps) => (
  <span class="option-text">
    <span>{p.option.name}</span>
    <AboutOption {...p} />
  </span>
);

/** The ids of the spells that these give, each once, by the character level that he gets it at. */
function givenSpells(parts: Pick<Feature, 'level' | 'effects'>[]): [level: number, ids: string[]][] {
  const given = parts
    .flatMap((part) => (part.effects ?? []).flatMap((e) => (e.kind === 'spells' ? Object.entries(e.spells) : []))
      .map(([from, ids]) => ({ level: Math.max(Number(from), part.level), ids })))
    .sort((a, b) => a.level - b.level);
  const byLevel = new Map<number, string[]>();
  const had = new Set<string>();
  for (const { level, ids } of given) {
    const fresh = ids.filter((id) => !had.has(id));
    fresh.forEach((id) => had.add(id));
    byLevel.set(level, [...(byLevel.get(level) ?? []), ...fresh]);
  }
  return [...byLevel];
}

/** The spells that an option gives, to read before he chooses it. A subclass gives those of its features. */
function OptionSpells({ option, kind }: { option: Option; kind: Choice['kind'] }) {
  const { spells, subclasses } = useLibrary();
  const subclass = kind === 'subclass' ? subclasses.find((s) => s.id === option.id) : undefined;
  const groups = givenSpells(subclass?.features ?? [{ level: 1, effects: option.effects }])
    .filter(([, ids]) => spellsById(ids, spells).length > 0);
  if (groups.length === 0) return null;
  return (
    <details class="option-spells">
      <summary>
        Read its spells<span class="visually-hidden">: {option.name}</span>
      </summary>
      {groups.map(([level, ids]) =>
        groups.length === 1 ? (
          <ReadSpells key={level} ids={ids} />
        ) : (
          <div key={level} role="group" aria-label={`Level ${level}`}>
            <p class="note">Level {level}</p>
            <ReadSpells ids={ids} />
          </div>
        ),
      )}
    </details>
  );
}

/** Every option, with those of a higher level out of the way below the rest, and long texts folded. */
function OptionRows(p: { options: Option[]; level: number; row(folded: Folded): ComponentChildren }) {
  const isLater = ({ option }: Folded) => (option.level ?? 0) > p.level;
  const folded = foldLong(p.options);
  const later = folded.filter(isLater);
  return (
    <>
      {folded.filter((f) => !isLater(f)).map(p.row)}
      {later.length > 0 && (
        <details class="later-options">
          <summary>
            From a higher level <small>{later.length}</small>
          </summary>
          {later.map(p.row)}
        </details>
      )}
    </>
  );
}

function SingleOptions({ active, level, onChange, onNone }: PickProps) {
  const name = useId();
  const row = ({ option: o, rest }: Folded) => {
    const off = active.unavailable.includes(o.id) ? whyOff(o, active, level) : undefined;
    return (
      <Fragment key={o.id}>
        <label class="option">
          <input
            type="radio"
            name={name}
            checked={active.chosen.includes(o.id)}
            disabled={off !== undefined}
            onChange={() => onChange([o.id])}
          />
          <OptionText option={o} off={off} />
        </label>
        <ReadMore name={o.name} rest={rest} />
        <OptionSpells option={o} kind={active.choice.kind} />
      </Fragment>
    );
  };
  return (
    <div class="options">
      <label class="option">
        {/* On a click, as a pick that is gone can be stored while this is checked already. */}
        <input type="radio" name={name} checked={active.chosen.length === 0} onClick={onNone} />
        <span class="option-text">Not chosen</span>
      </label>
      <OptionRows options={active.choice.options} level={level} row={row} />
    </div>
  );
}

function SeveralOptions({ active, level, onChange, mostOfUse }: PickProps) {
  const { chosen, count } = active;
  // Those he has, to swap one without a search. Only as it opens, so that no row moves under his finger.
  const [first] = useState(chosen);
  const { options } = active.choice;
  const inOrder = [...options.filter((o) => first.includes(o.id)), ...options.filter((o) => !first.includes(o.id))];
  const row = ({ option: o, rest }: Folded) => {
    const ticked = chosen.includes(o.id);
    const off = active.unavailable.includes(o.id) ? whyOff(o, active, level) : undefined;
    if (maxEach(active, o.id) > 1) {
      const copies = copiesOf(o.id, chosen);
      const use = off === undefined ? mostOfUse?.(o) : undefined;
      const useless = use !== undefined && copies >= use.most && copies < maxEach(active, o.id);
      return (
        <Fragment key={o.id}>
          <CountedOption
            id={o.id}
            name={o.name}
            total={String(copies)}
            full={off !== undefined || useless || copies >= maxEach(active, o.id) || chosen.length >= count}
            chosen={chosen}
            onChange={onChange}
            about={<AboutOption option={o} off={useless ? use.why : off} />}
          >
            <span class="option-text">
              <span>{o.name}</span>
            </span>
          </CountedOption>
          <ReadMore name={o.name} rest={rest} />
          <OptionSpells option={o} kind={active.choice.kind} />
        </Fragment>
      );
    }
    return (
      <Fragment key={o.id}>
        <label class="option">
          <input
            type="checkbox"
            checked={ticked}
            disabled={off !== undefined || (!ticked && chosen.length >= count)}
            onChange={() => onChange(ticked ? chosen.filter((id) => id !== o.id) : [...chosen, o.id])}
          />
          <OptionText option={o} off={off} />
        </label>
        <ReadMore name={o.name} rest={rest} />
        <OptionSpells option={o} kind={active.choice.kind} />
      </Fragment>
    );
  };
  return (
    <div class="options">
      <OptionRows options={inOrder} level={level} row={row} />
    </div>
  );
}

/** An option that can be picked more than once. */
function CountedOption(p: {
  id: string;
  name: string;
  total: string;
  full: boolean;
  describedBy?: string;
  chosen: string[];
  onChange(chosen: string[]): void;
  /** Below the name and the buttons, so that it has the whole width. */
  about?: ComponentChildren;
  children: ComponentChildren;
}) {
  const last = p.chosen.lastIndexOf(p.id);
  return (
    <div class="option boost">
      {p.children}
      <button
        type="button"
        class="step"
        aria-label={`Take 1 from ${p.name}`}
        disabled={last < 0}
        onClick={() => p.onChange(p.chosen.filter((_, i) => i !== last))}
      >
        −
      </button>
      <output class="boost-total">{p.total}</output>
      <button
        type="button"
        class="step"
        aria-label={`Add 1 to ${p.name}`}
        aria-describedby={p.describedBy}
        disabled={p.full}
        onClick={() => p.onChange([...p.chosen, p.id])}
      >
        +
      </button>
      {p.about && <div class="option-about">{p.about}</div>}
    </div>
  );
}

/** Why raising a score would do nothing. It may be past what this choice can do, whose highest is then given too. */
const toppedText = (name: string, score: number, max = MAX_SCORE): string =>
  score > max
    ? `${name} is already ${score}, and this can only raise it to ${max}.`
    : `${name} is already ${score}, the highest this can raise it to.`;

function BoostOptions({ active, onChange }: PickProps) {
  const { choice, chosen, count } = active;
  const limit = maxEach(active);
  const noteId = useId();
  return (
    <>
      <p>No more than {limit} on any one ability.</p>
      <div class="options">
        {choice.options.map((o) => {
          const boost = copiesOf(o.id, chosen);
          const full = boost >= limit || chosen.length >= count;
          const topped = active.topped?.find((t) => t.ability === o.id);
          // Only a warning, and only while a point here is wasted or the next one would be.
          const note = topped && (topped.wasted || !full) ? toppedText(o.name, topped.score, choice.max) : undefined;
          const describedBy = note && `${noteId}-${o.id}`;
          return (
            <CountedOption
              key={o.id}
              id={o.id}
              name={o.name}
              total={`+${boost}`}
              full={full}
              describedBy={describedBy}
              chosen={chosen}
              onChange={onChange}
            >
              <span class="option-text">
                {o.name}
                {note && <small id={describedBy}>{note}</small>}
              </span>
            </CountedOption>
          );
        })}
      </div>
    </>
  );
}
