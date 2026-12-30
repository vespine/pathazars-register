import { partOf, withAbilities, withOptions } from '../../homebrew/backgroundParts';
import type { Ability, Background } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { useLibrary } from '../LibraryContext';
import { guideHref } from '../useRoute';
import { EquipmentEditor } from './EquipmentEditor';
import { FeaturesEditor } from './FeaturesEditor';
import { ItemChoices } from './ItemChoices';
import { NamesField, TextField, TickBoxes } from './fields';

/** How many a background gives. */
const ABILITIES = 3;
const SKILLS = 2;

export function BackgroundForm({ background, onChange }: { background: Background; onChange(b: Background): void }) {
  const { skills } = useLibrary();
  const change = (patch: Partial<Background>) => onChange({ ...background, ...patch });
  const boosts = partOf(background, 'abilityBoost');
  const equipment = partOf(background, 'equipment');

  return (
    <>
      <p>
        <a class="button" href={guideHref(background.id)}>
          Go through it step by step
        </a>
      </p>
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
          onChange={(ticked) => onChange(withAbilities(background, ticked))}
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
        onChange={(options) => onChange(withOptions(background, 'equipment', options))}
      />
    </>
  );
}
