// One trait or feature: its name, its text, and any of six building blocks. Classes use it too.

import type { ComponentChildren } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { HINTS, type OfferHintId } from '../../homebrew/hints';
import { HIGHEST_LEVEL, LONGEST_LIST, newInnerId, usualFeatureLabel } from '../../homebrew/model';
import { canAddBack } from '../../homebrew/usualParts';
import type { Choice, Effect, Feature, Tracker } from '../../rules/types';
import { useHints } from '../hintsSetting';
import { useLibrary } from '../LibraryContext';
import { ChoiceEditor, newOption } from './ChoiceEditor';
import { ColumnEditor } from './ColumnEditor';
import { effectText, spellcastingLines, spellsToReadText } from './describe';
import { EffectEditor, isEditable, newBonus } from './EffectEditor';
import { Block, RemoveButton, SelectField, TextField, useFocusNext } from './fields';
import { SeeExamples } from './Hints';
import { KeptLines } from './KeptPart';
import { TrackerEditor } from './TrackerEditor';

const LEVELS = Array.from({ length: HIGHEST_LEVEL }, (_, i) => [String(i + 1), String(i + 1)] as const);

/** The whole of it, to open the form at. */
export const featureId = (f: Pick<Feature, 'id'>) => `feature-${f.id}`;

/** The field that takes the focus when the feature is new. */
export const featureNameId = (f: Feature) => `feature-${f.id}-name`;

/** The field that keeps the focus when the feature moves to another level. */
export const featureLevelId = (f: Feature) => `feature-${f.id}-level`;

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

const hasContent = ({ name, text, tracker, effects, choices, column, spellcasting, spellsToRead }: Feature): boolean =>
  Boolean(name.trim() || text.trim() || tracker || effects || choices || column || spellcasting || spellsToRead);

/** Whether the form could make this feature again, were it taken out. `withLevel` is as for `canAddBack`. */
const canAddFeatureBack = ({ choices = [], effects = [], spellcasting, spellsToRead, tracker }: Feature, withLevel: boolean): boolean =>
  !spellcasting && !spellsToRead && tracker?.note === undefined && effects.every(isEditable) && choices.every((c) => canAddBack(c, withLevel));

export function FeatureEditor(p: {
  feature: Feature;
  withLevel: boolean;
  /** The name of the class it is in, if that is a copy. */
  copyName?: string;
  onChange(f: Feature): void;
  onRemove(): void;
  /** More buttons, beside the one that removes it. */
  actions?: ComponentChildren;
}) {
  const { feature: f } = p;
  const { tracker, effects = [], choices = [], column, spellcasting, spellsToRead } = f;
  const { skills } = useLibrary();
  const prefix = featureId(f);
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
    setParts({ tracker: { id: newInnerId(), name: '', mode, shortRest: 0, ...kept } });
    focusNext(`${prefix}-tracker`);
  };
  const addEffect = (effect: Effect) => {
    effectKeys.current.push(nextKey.current++);
    setParts({ effects: [...effects, effect] });
    focusNext(effectId(effects.length));
  };
  const addChoice = () => {
    const choice: Choice = { id: newInnerId(), label: '', count: { 1: 1 }, kind: 'plain', options: [newOption()] };
    setParts({ choices: [...choices, choice] });
    focusNext(`${prefix}-choice-${choice.id}`);
  };
  const addColumn = () => {
    setParts({ column: { name: '', values: {} } });
    focusNext(`${prefix}-column`);
  };

  const moreEffects = effects.length < LONGEST_LIST;
  const offers: (Offer | false)[] = [
    !tracker && { name: 'Limited uses', hint: 'uses', about: 'Strong things get a limit.', add: () => addTracker('uses') },
    !tracker && { name: 'A counter', hint: 'counter', about: 'For points that go up and down in a fight.', add: () => addTracker('counter') },
    moreEffects && { name: 'A number bonus', hint: 'bonus', about: 'It changes a number on the sheet.', add: () => addEffect(newBonus()) },
    moreEffects && { name: 'Training', hint: 'training', about: 'You are good at a skill, or can use a tool.', add: () => addEffect({ kind: 'training', training: {} }) },
    choices.length < LONGEST_LIST && { name: 'A pick from a list', hint: 'pick', about: 'You choose one when you make the character.', add: addChoice },
    !column && { name: 'Something that grows with level', hint: 'grows', about: 'It gets stronger.', add: addColumn },
  ];

  return (
    <div id={featureId(f)} class="panel feature-editor" role="group" tabIndex={-1} aria-label={f.name.trim() || 'Not named yet'}>
      <div class="block-head">
        <TextField id={featureNameId(f)} label="Name" value={f.name} onChange={(name) => p.onChange({ ...f, name })} />
        {p.withLevel && (
          <SelectField
            id={featureLevelId(f)}
            label="Level"
            value={String(f.level)}
            options={LEVELS}
            onChange={(level) => p.onChange({ ...f, level: Number(level) })}
          />
        )}
      </div>
      <TextField label="What it does" long value={f.text} onChange={(text) => p.onChange({ ...f, text })} />
      {spellsToRead && <KeptLines lines={[spellsToReadText(spellsToRead)]} />}
      {spellcasting && (
        <div class="block" role="group" aria-labelledby={`${prefix}-spellcasting`}>
          <div class="block-head">
            <h4 id={`${prefix}-spellcasting`}>Spellcasting</h4>
          </div>
          <KeptLines lines={spellcastingLines(spellcasting)} />
        </div>
      )}
      {tracker && (
        <TrackerEditor
          id={`${prefix}-tracker`}
          tracker={tracker}
          placeholder={f.name}
          onChange={(next) => setParts({ tracker: next })}
          onRemove={() => takeOut({ tracker: undefined })}
        />
      )}
      {effects.map((effect, i) => {
        const onRemove = () => {
          effectKeys.current.splice(i, 1);
          takeOut({ effects: effects.filter((_, j) => j !== i) });
        };
        return isEditable(effect) ? (
          <EffectEditor
            key={effectKeys.current[i]}
            id={effectId(i)}
            effect={effect}
            onChange={(next) => setParts({ effects: effects.map((e, j) => (j === i ? next : e)) })}
            onRemove={onRemove}
          />
        ) : (
          <Block key={effectKeys.current[i]} id={effectId(i)} title="Something else it does" ask forGood onRemove={onRemove}>
            <KeptLines lines={[effectText(effect, skills)]} />
          </Block>
        );
      })}
      {choices.map((choice) => (
        <ChoiceEditor
          key={choice.id}
          id={`${prefix}-choice-${choice.id}`}
          choice={choice}
          placeholder={usualFeatureLabel(f.name, choice.kind, p.copyName)}
          forGood={!canAddBack(choice, p.withLevel)}
          onChange={(next) => setParts({ choices: choices.map((c) => (c === choice ? next : c)) })}
          onRemove={() => takeOut({ choices: choices.filter((c) => c !== choice) })}
        />
      ))}
      {column && (
        <ColumnEditor
          id={`${prefix}-column`}
          column={column}
          placeholder={f.name}
          onChange={(next) => setParts({ column: next })}
          onRemove={() => takeOut({ column: undefined })}
        />
      )}
      <AddMenu id={addId} offers={offers.filter((o) => o !== false)} />
      <div class="toolbar feature-actions">
        {p.actions}
        <RemoveButton
          what={f.name.trim() || 'Not named yet'}
          ask={hasContent(f)}
          forGood={!canAddFeatureBack(f, p.withLevel)}
          onRemove={p.onRemove}
        />
      </div>
    </div>
  );
}

interface Offer {
  name: string;
  /** When he would want it. */
  about: string;
  hint: OfferHintId;
  add(): void;
}

function AddMenu({ id, offers }: { id: string; offers: Offer[] }) {
  const [open, setOpen] = useState(false);
  const [hints] = useHints();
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
                  <small id={`${listId}-${i}`}>
                    {o.about}
                    {hints && <> <em>{HINTS[o.hint].text}</em></>}
                  </small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {open && hints && (
        <SeeExamples of="Things to add" groups={offers.map((o) => ({ title: o.name, examples: HINTS[o.hint].examples }))} />
      )}
    </div>
  );
}
