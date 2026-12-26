// One trait or feature: its name, its text, and any of six building blocks. Classes use it too.

import type { ComponentChildren } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { HIGHEST_LEVEL, LONGEST_LIST, newInnerId } from '../../homebrew/model';
import type { Choice, Effect, Feature, Tracker } from '../../rules/types';
import { ChoiceEditor, newOption } from './ChoiceEditor';
import { ColumnEditor } from './ColumnEditor';
import { EffectEditor, newBonus } from './EffectEditor';
import { RemoveButton, SelectField, TextField, useFocusNext } from './fields';
import { TrackerEditor } from './TrackerEditor';

const LEVELS = Array.from({ length: HIGHEST_LEVEL }, (_, i) => [String(i + 1), String(i + 1)] as const);

/** The field that takes the focus when the feature is new. */
export const featureNameId = (f: Feature) => `feature-${f.id}-name`;

/** The parts of a feature that are missing when there is nothing in them. */
type Parts = Partial<Pick<Feature, 'tracker' | 'effects' | 'choices' | 'column'>>;

/** With the changed parts, leaving out any that are now undefined or empty. */
function withParts(feature: Feature, parts: Parts): Feature {
  const result = { ...feature, ...parts };
  for (const key of ['tracker', 'effects', 'choices', 'column'] as const) {
    const part = result[key];
    if (part === undefined || (Array.isArray(part) && part.length === 0)) delete result[key];
  }
  return result;
}

/** A part that still has the feature's name goes on having it. */
function renamed(feature: Feature, name: string): Feature {
  const { tracker, choices, column } = feature;
  const follow = (own: string) => (own === feature.name ? name : own);
  return {
    ...feature,
    name,
    ...(tracker && { tracker: { ...tracker, name: follow(tracker.name) } }),
    ...(choices && { choices: choices.map((c) => ({ ...c, label: follow(c.label) })) }),
    ...(column && { column: { ...column, name: follow(column.name) } }),
  };
}

const hasContent = ({ name, text, tracker, effects, choices, column }: Feature): boolean =>
  Boolean(name.trim() || text.trim() || tracker || effects || choices || column);

export function FeatureEditor(p: {
  feature: Feature;
  withLevel: boolean;
  onChange(f: Feature): void;
  onRemove(): void;
  /** More buttons, beside the one that removes it. */
  actions?: ComponentChildren;
}) {
  const { feature: f } = p;
  const { tracker, effects = [], choices = [], column } = f;
  const prefix = `feature-${f.id}`;
  const addId = `${prefix}-add`;
  const focusNext = useFocusNext();
  const setParts = (parts: Parts) => p.onChange(withParts(f, parts));

  // Effects have no ids of their own, so what is half typed in one is kept with it by a number here.
  const effectKeys = useRef<number[]>([]);
  const nextKey = useRef(0);
  while (effectKeys.current.length < effects.length) effectKeys.current.push(nextKey.current++);
  const effectId = (i: number) => `${prefix}-effect-${effectKeys.current[i]}`;

  /** Takes a part out. The focus can't stay on a button that has gone. */
  const takeOut = (parts: Parts) => {
    setParts(parts);
    focusNext(addId);
  };
  const addTracker = (mode: 'uses' | 'counter') => {
    const kept: Pick<Tracker, 'max' | 'longRest'> =
      mode === 'uses' ? { max: 1, longRest: 'all' } : { max: null, longRest: 0 };
    setParts({ tracker: { id: newInnerId(), name: f.name, mode, shortRest: 0, ...kept } });
    focusNext(`${prefix}-tracker`);
  };
  const addEffect = (effect: Effect) => {
    effectKeys.current.push(nextKey.current++);
    setParts({ effects: [...effects, effect] });
    focusNext(effectId(effects.length));
  };
  const addChoice = () => {
    const choice: Choice = { id: newInnerId(), label: f.name, count: { 1: 1 }, kind: 'plain', options: [newOption()] };
    setParts({ choices: [...choices, choice] });
    focusNext(`${prefix}-choice-${choice.id}`);
  };
  const addColumn = () => {
    setParts({ column: { name: f.name, values: {} } });
    focusNext(`${prefix}-column`);
  };

  const moreEffects = effects.length < LONGEST_LIST;
  const offers: (Offer | false)[] = [
    !tracker && { name: 'Limited uses', about: 'Boxes to tick, such as 2 each day.', add: () => addTracker('uses') },
    !tracker && { name: 'A counter', about: 'A number you move up and down.', add: () => addTracker('counter') },
    moreEffects && { name: 'A number bonus', about: 'More Speed, Armour Class or Hit Points.', add: () => addEffect(newBonus()) },
    moreEffects && { name: 'Training', about: 'Skills, saves, armour, weapons and more.', add: () => addEffect({ kind: 'training', training: {} }) },
    choices.length < LONGEST_LIST && { name: 'A pick from a list', about: 'Write the options and pick on the sheet.', add: addChoice },
    !column && { name: 'Something that grows with level', about: 'Such as 1d6, then 2d6 at level 5.', add: addColumn },
  ];

  return (
    <div class="panel feature-editor" role="group" aria-label={f.name.trim() || 'Not named yet'}>
      <div class="block-head">
        <TextField id={featureNameId(f)} label="Name" value={f.name} onChange={(name) => p.onChange(renamed(f, name))} />
        {p.withLevel && (
          <SelectField
            label="Level"
            value={String(f.level)}
            options={LEVELS}
            onChange={(level) => p.onChange({ ...f, level: Number(level) })}
          />
        )}
      </div>
      <TextField label="What it does" long value={f.text} onChange={(text) => p.onChange({ ...f, text })} />
      {tracker && (
        <TrackerEditor
          id={`${prefix}-tracker`}
          tracker={tracker}
          onChange={(next) => setParts({ tracker: next })}
          onRemove={() => takeOut({ tracker: undefined })}
        />
      )}
      {effects.map((effect, i) => (
        <EffectEditor
          key={effectKeys.current[i]}
          id={effectId(i)}
          effect={effect}
          onChange={(next) => setParts({ effects: effects.map((e, j) => (j === i ? next : e)) })}
          onRemove={() => {
            effectKeys.current.splice(i, 1);
            takeOut({ effects: effects.filter((_, j) => j !== i) });
          }}
        />
      ))}
      {choices.map((choice) => (
        <ChoiceEditor
          key={choice.id}
          id={`${prefix}-choice-${choice.id}`}
          choice={choice}
          onChange={(next) => setParts({ choices: choices.map((c) => (c === choice ? next : c)) })}
          onRemove={() => takeOut({ choices: choices.filter((c) => c !== choice) })}
        />
      ))}
      {column && (
        <ColumnEditor
          id={`${prefix}-column`}
          column={column}
          onChange={(next) => setParts({ column: next })}
          onRemove={() => takeOut({ column: undefined })}
        />
      )}
      <AddMenu id={addId} offers={offers.filter((o) => o !== false)} />
      <div class="toolbar feature-actions">
        {p.actions}
        <RemoveButton what={f.name.trim() || 'Not named yet'} ask={hasContent(f)} onRemove={p.onRemove} />
      </div>
    </div>
  );
}

interface Offer {
  name: string;
  about: string;
  add(): void;
}

function AddMenu({ id, offers }: { id: string; offers: Offer[] }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  return (
    <div>
      <button id={id} type="button" class="add" aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => setOpen(!open)}>
        Add to this...
      </button>
      {open && (
        <ul id={listId} class="offers" aria-label="Add to this...">
          {offers.map((o, i) => (
            <li key={o.name}>
              <button
                type="button"
                class="row"
                aria-label={o.name}
                aria-describedby={`${listId}-${i}`}
                onClick={() => {
                  setOpen(false);
                  o.add();
                }}
              >
                <span>
                  {o.name}
                  <small id={`${listId}-${i}`}>{o.about}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
