import { newInnerId } from '../../homebrew/model';
import type { Ability, Background, Choice, Option } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { useLibrary } from '../LibraryContext';
import { EquipmentEditor } from './EquipmentEditor';
import { FeaturesEditor } from './FeaturesEditor';
import { ItemChoices } from './ItemChoices';
import { NamesField, TextField, TickBoxes } from './fields';

/** How many a background gives. */
const ABILITIES = 3;
const SKILLS = 2;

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
          hint="abilityScores"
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
          hint="backgroundSkills"
          note="Tick two."
          options={skills.map((s) => [s.id, s.name] as const)}
          ticked={background.skills}
          most={SKILLS}
          onChange={(ticked) => change({ skills: ticked })}
        />
        <NamesField
          label="Tool"
          hint="tool"
          note="Such as Cook's Utensils. If there is more than one, put a comma between them."
          names={background.tools}
          onChange={(tools) => change({ tools })}
        />
        <ItemChoices
          kind="background"
          item={background}
          shown={[boosts, equipment]}
          onChange={(next) => change({ choices: next })}
        />
      </section>
      <FeaturesEditor
        title="Feat"
        one="feat"
        hint="feat"
        note="A background gives one feat."
        features={background.features}
        onChange={(features) => change({ features })}
      />
      <EquipmentEditor
        note="Write out each choice. Most backgrounds give a set of things, or 50 GP."
        options={equipment?.options ?? []}
        onChange={(options) => setOptions('equipment', equipment, options)}
      />
    </>
  );
}
