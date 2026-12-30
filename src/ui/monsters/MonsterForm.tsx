// Everything about a monster on one page, for when he knows what he wants.

import { useMemo } from 'preact/hooks';
import { skills as SKILLS } from '../../content/srd52/shared/skills';
import type { HintId } from '../../homebrew/hints';
import { newInnerId } from '../../homebrew/model';
import { dangerWords } from '../../monsters/byDanger';
import {
  CREATURE_TYPES, DAMAGE_TYPES, DANGERS, FARTHEST, HIGHEST_BONUS, HIGHEST_MONSTER_SCORE, MOST_ATTACKS, MOST_PARTS, present, SIZES,
  type Monster, type Part,
} from '../../monsters/model';
import { numbersOf } from '../../monsters/numbers';
import type { Ability } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { SelectField, TextField, TickBoxes, useFocusNext } from '../homebrew/fields';
import { useOpenAtPart } from '../homebrew/guide/moving';
import { Hint } from '../homebrew/Hints';
import { NumberField } from '../homebrew/NumberField';
import { useOrder } from '../homebrew/useOrder';
import { changeMonsterHref, monsterHref } from '../useRoute';
import { Nudges, OWN_ARMOR_CLASS_ID, OWN_HIT_POINTS_ID } from './Nudges';
import { OwnNumberField, OwnRollField } from './OwnFields';
import { PartEditor, partNameId } from './PartEditor';
import { PictureField } from './PictureField';

const same = <T extends string>(values: readonly T[]) => values.map((v) => [v, v] as const);
const DANGER_OPTIONS = DANGERS.map((danger) => [danger, `${danger}: ${dangerWords(danger)}`] as const);
/** Those of the rules. */
const CONDITIONS = [
  'Blinded', 'Charmed', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified',
  'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious',
];
const OTHER_SPEEDS = [['fly', 'Fly'], ['swim', 'Swim'], ['climb', 'Climb'], ['burrow', 'Dig']] as const;

export function MonsterForm({ monster: m, onChange }: { monster: Monster; onChange(m: Monster): void }) {
  const numbers = useMemo(() => numbersOf(m), [m]);
  /** What they would be if he had set none himself. */
  const given = useMemo(() => numbersOf({ ...m, own: {} }), [m]);
  const { own, speeds, shrugsOff, secret } = m;
  const change = (patch: Partial<Monster>) => onChange({ ...m, ...patch });
  const setOwn = (patch: Monster['own']) => change({ own: present({ ...own, ...patch }) });
  const setScore = (ability: Ability, score: number | undefined) => {
    const scores = present({ ...own.scores, [ability]: score });
    setOwn({ scores: Object.keys(scores).length > 0 ? scores : undefined });
  };
  const setSecret = (patch: Partial<Monster['secret']>) => change({ secret: { ...secret, ...patch } });
  const hurts = (list: 'resists' | 'immune' | 'hates', label: string) => (
    <TickBoxes
      label={label}
      hint={list}
      options={same(DAMAGE_TYPES)}
      ticked={shrugsOff[list]}
      onChange={(ticked) => change({ shrugsOff: { ...shrugsOff, [list]: ticked } })}
    />
  );
  useOpenAtPart();
  return (
    <>
      <div class="toolbar">
        <a class="button" href={changeMonsterHref(m.id)}>
          Go through it step by step
        </a>
        <a class="button" href={monsterHref(m.id)}>
          See its page
        </a>
      </div>
      <section class="panel form-fields" aria-labelledby="about-title">
        <h2 id="about-title">About it</h2>
        <TextField label="Name" value={m.name} onChange={(name) => change({ name })} />
        <TextField label="What everyone sees" long hint="look" value={m.look} onChange={(look) => change({ look })} />
        <TextField label="Phineas’s sales pitch" long hint="pitch" value={m.pitch} onChange={(pitch) => change({ pitch })} />
        <PictureField monster={m} />
        <div class="amount">
          <SelectField label="Size" value={m.size} options={same(SIZES)} onChange={(size) => change({ size })} />
          <SelectField label="Kind of creature" value={m.type} options={same(CREATURE_TYPES)} onChange={(type) => change({ type })} />
          <SelectField label="Danger (CR)" hint="danger" value={m.danger} options={DANGER_OPTIONS} onChange={(danger) => change({ danger })} />
        </div>
      </section>
      <section class="panel form-fields" aria-labelledby="secret-title">
        <h2 id="secret-title">Its secret</h2>
        <Hint id="secret" of="Its secret" />
        <TextField label="What it really is" long value={secret.truth} onChange={(truth) => setSecret({ truth })} />
        <TextField label="How somebody could find out" long value={secret.tell} onChange={(tell) => setSecret({ tell })} />
        <TextField label="What it wants" long value={secret.wants} onChange={(wants) => setSecret({ wants })} />
      </section>
      <section class="panel form-fields" aria-labelledby="numbers-title">
        <h2 id="numbers-title">Its numbers</h2>
        <p class="note">They all go with the danger. Give them a nudge, or set your own below.</p>
        <Nudges monster={m} onChange={onChange} onField={(id) => document.getElementById(id)!.focus()} />
        <div class="amount">
          <OwnNumberField
            id={OWN_ARMOR_CLASS_ID}
            label="Armor Class"
            hint="armorClass"
            value={own.armorClass}
            given={String(given.armorClass)}
            most={HIGHEST_BONUS}
            onChange={(armorClass) => setOwn({ armorClass })}
          />
          <OwnRollField
            id={OWN_HIT_POINTS_ID}
            label="Hit Points"
            hint="hitPoints"
            value={own.hitPoints}
            given={given.hitPoints.dice || String(given.hitPoints.average)}
            onChange={(hitPoints) => setOwn({ hitPoints })}
          />
          <OwnNumberField
            label="Attacks on its turn"
            hint="attacks"
            value={own.attacks}
            given={String(given.attacks)}
            most={MOST_ATTACKS}
            onChange={(attacks) => setOwn({ attacks })}
          />
        </div>
        <Hint id="scores" of="Ability scores" />
        <div class="amount scores-edited">
          {ABILITY_NAMES.map(([ability, name]) => (
            <OwnNumberField
              key={ability}
              label={name}
              value={own.scores?.[ability]}
              given={String(given.scores[ability])}
              least={1}
              most={HIGHEST_MONSTER_SCORE}
              onChange={(score) => setScore(ability, score)}
            />
          ))}
        </div>
      </section>
      <section class="panel form-fields" aria-labelledby="speeds-title">
        <h2 id="speeds-title">How it gets about</h2>
        <Hint id="speeds" of="How it gets about" />
        <div class="amount">
          <NumberField label="Walk" value={speeds.walk} most={FARTHEST} step={5} onChange={(walk) => change({ speeds: { ...speeds, walk } })} />
          {OTHER_SPEEDS.map(([way, label]) => (
            <NumberField
              key={way}
              label={label}
              value={speeds[way] ?? null}
              most={FARTHEST}
              step={5}
              onChange={(feet) => change({ speeds: { ...speeds, [way]: feet } })}
              onBlank={() => change({ speeds: present({ ...speeds, [way]: undefined }) })}
            />
          ))}
        </div>
      </section>
      <section class="panel form-fields" aria-labelledby="shrugs-title">
        <h2 id="shrugs-title">What hurts it, and what doesn’t</h2>
        {hurts('hates', 'What it can’t stand')}
        {hurts('resists', 'What hurts it half as much')}
        {hurts('immune', 'What can’t hurt it')}
        <TickBoxes
          label="Conditions that it can’t have"
          hint="conditions"
          // One of his own, from a file, is there to be taken off.
          options={same([...new Set([...CONDITIONS, ...shrugsOff.conditions])])}
          ticked={shrugsOff.conditions}
          onChange={(conditions) => change({ shrugsOff: { ...shrugsOff, conditions } })}
        />
      </section>
      <section class="panel form-fields" aria-labelledby="good-at-title">
        <h2 id="good-at-title">What it is good at</h2>
        <TickBoxes
          label="Skills"
          hint="monsterSkills"
          options={SKILLS.map((s) => [s.id, s.name] as const)}
          ticked={m.skills}
          onChange={(skills) => change({ skills })}
        />
        <TextField label="Senses" hint="senses" value={m.senses} onChange={(senses) => change({ senses })} />
        <TextField label="Languages" hint="languages" value={m.languages} onChange={(languages) => change({ languages })} />
      </section>
      {LISTS.map((l) => (
        <Parts key={l.list} {...l} parts={m[l.list]} numbers={numbers} onChange={(parts) => change({ [l.list]: parts })} />
      ))}
    </>
  );
}

interface ListWords {
  list: 'traits' | 'actions' | 'bonusActions' | 'reactions';
  title: string;
  /** With its article. */
  one: string;
  hint: HintId;
}
const LISTS: ListWords[] = [
  { list: 'traits', title: 'Traits', one: 'a trait', hint: 'monsterTraits' },
  { list: 'actions', title: 'Actions', one: 'an action', hint: 'actions' },
  { list: 'bonusActions', title: 'Bonus Actions', one: 'a bonus action', hint: 'bonusActions' },
  { list: 'reactions', title: 'Reactions', one: 'a reaction', hint: 'reactions' },
];

function Parts(p: ListWords & { parts: Part[]; numbers: ReturnType<typeof numbersOf>; onChange(parts: Part[]): void }) {
  const { list, parts, onChange } = p;
  const focusNext = useFocusNext();
  const moveButtons = useOrder(parts, onChange, list, focusNext);
  const addId = `add-${list}`;
  const add = () => {
    const part: Part = { id: newInnerId(), name: '', text: '' };
    onChange([...parts, part]);
    focusNext(partNameId(part));
  };
  return (
    <section class="features-editor" aria-labelledby={`${addId}-title`}>
      <h2 id={`${addId}-title`}>{p.title}</h2>
      <Hint id={p.hint} of={p.title} />
      {parts.map((part) => (
        <PartEditor
          key={part.id}
          part={part}
          what={p.one.split(' ').slice(1).join(' ')}
          numbers={p.numbers}
          onChange={(next) => onChange(parts.map((other) => (other === part ? next : other)))}
          onRemove={() => {
            onChange(parts.filter((other) => other !== part));
            focusNext(addId);
          }}
          actions={moveButtons(part)}
        />
      ))}
      {parts.length < MOST_PARTS && (
        <button id={addId} type="button" class="primary" onClick={add}>
          Add {p.one}
        </button>
      )}
    </section>
  );
}
