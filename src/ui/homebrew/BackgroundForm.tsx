import { newInnerId, usualLabel } from '../../homebrew/model';
import { itemName } from '../../homebrew/onSheet';
import type { Ability, Background, Choice, Option } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { useLibrary } from '../LibraryContext';
import { ChoiceEditor } from './ChoiceEditor';
import { FeaturesEditor } from './FeaturesEditor';
import { NamesField, RemoveButton, TextField, TickBoxes, useFocusNext } from './fields';

/** How many a background gives. */
const ABILITIES = 3;
const SKILLS = 2;

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** What these choices are like when he first fills them in. The label follows the background's name. */
const START = {
  // 2 and 1, or 1 each.
  abilityBoost: { label: '', count: { 1: 3 }, maxEach: 2, kind: 'abilityBoost' },
  equipment: { label: '', count: { 1: 1 }, kind: 'equipment' },
} satisfies Record<string, Omit<Choice, 'id' | 'options'>>;

export function BackgroundForm({ background, onChange }: { background: Background; onChange(b: Background): void }) {
  const { skills } = useLibrary();
  const change = (patch: Partial<Background>) => onChange({ ...background, ...patch });
  const { choices } = background;

  const boosts = choices.find((c) => c.kind === 'abilityBoost');
  const equipment = choices.find((c) => c.kind === 'equipment');
  // Such as a kind of Gaming Set, in a copy.
  const others = choices.filter((c) => c !== boosts && c !== equipment);

  const replace = (old: Choice, next: Choice) => change({ choices: choices.map((c) => (c === old ? next : c)) });
  /** The choice stays once made, even with no options, so that its id never changes. */
  const setOptions = (kind: keyof typeof START, old: Choice | undefined, options: Option[]) =>
    old
      ? replace(old, { ...old, options })
      : change({ choices: [...choices, { id: newInnerId(), ...START[kind], options }] });

  return (
    <>
      <section class="panel form-fields" aria-label="About the background">
        <TextField label="Name" value={background.name} onChange={(name) => change({ name })} />
        <TextField
          label="Description"
          long
          note="Just for you. It isn't shown on the sheet."
          value={background.description ?? ''}
          onChange={(description) => change({ description })}
        />
        <TickBoxes<Ability>
          label="Ability scores"
          note="Tick three. On the sheet you raise one by 2 and another by 1, or all three by 1."
          options={ABILITY_NAMES}
          ticked={(boosts?.options ?? []).map((o) => o.id as Ability)}
          most={ABILITIES}
          onChange={(ticked) =>
            setOptions('abilityBoost', boosts, ticked.map((id) => ({ id, name: new Map(ABILITY_NAMES).get(id) ?? id })))
          }
        />
        <TickBoxes
          label="Skills"
          note="Tick two."
          options={skills.map((s) => [s.id, s.name] as const)}
          ticked={background.skills}
          most={SKILLS}
          onChange={(ticked) => change({ skills: ticked })}
        />
        <NamesField
          label="Tool"
          note="Such as Cook's Utensils. If there is more than one, put a comma between them."
          names={background.tools}
          onChange={(tools) => change({ tools })}
        />
        {others.map((c) => (
          <ChoiceEditor
            key={c.id}
            id={`choice-${c.id}`}
            choice={c}
            placeholder={usualLabel(itemName('background', background.name), c.kind)}
            onChange={(next) => replace(c, next)}
            onRemove={() => change({ choices: choices.filter((other) => other !== c) })}
          />
        ))}
      </section>
      <FeaturesEditor
        title="Feat"
        one="feat"
        note="A background gives one feat."
        features={background.features}
        onChange={(features) => change({ features })}
      />
      <EquipmentEditor
        options={equipment?.options ?? []}
        onChange={(options) => setOptions('equipment', equipment, options)}
      />
    </>
  );
}

/** Packages to choose between. Each is only called A, B and so on. */
function EquipmentEditor({ options, onChange }: { options: Option[]; onChange(options: Option[]): void }) {
  const focusNext = useFocusNext();
  const setOptions = (next: Option[]) => onChange(next.map((o, i) => ({ ...o, name: LETTERS[i] ?? o.name })));
  const fieldId = (o: Option) => `equipment-${o.id}`;
  return (
    <section class="panel form-fields" aria-labelledby="equipment-title">
      <h2 id="equipment-title">Starting equipment</h2>
      <p class="note">Write out each choice. Most backgrounds give a set of things, or 50 GP.</p>
      {options.map((o, i) => (
        <div class="with-remove" key={o.id}>
          <TextField
            id={fieldId(o)}
            label={`Choice ${LETTERS[i] ?? o.name}`}
            long
            value={o.text ?? ''}
            onChange={(text) => setOptions(options.map((other) => (other === o ? { ...o, text } : other)))}
          />
          <RemoveButton
            what={`Choice ${LETTERS[i] ?? o.name}`}
            ask={Boolean(o.text?.trim())}
            onRemove={() => {
              setOptions(options.filter((other) => other !== o));
              focusNext('add-equipment');
            }}
          />
        </div>
      ))}
      {options.length < LETTERS.length && (
        <button
          id="add-equipment"
          type="button"
          class="add"
          onClick={() => {
            const o: Option = { id: newInnerId(), name: '', text: '' };
            setOptions([...options, o]);
            focusNext(fieldId(o));
          }}
        >
          Add a choice of equipment
        </button>
      )}
    </section>
  );
}
