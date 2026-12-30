import type { Species } from '../../rules/types';
import { useHints } from '../hintsSetting';
import { guideHref } from '../useRoute';
import { SelectField, TextField } from './fields';
import { FeaturesEditor } from './FeaturesEditor';
import { Hint } from './Hints';
import { ItemChoices } from './ItemChoices';
import { NumberField } from './NumberField';

const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Small or Medium'].map((size) => [size, size] as const);

export function SpeciesForm({ species, onChange }: { species: Species; onChange(s: Species): void }) {
  const [hints] = useHints();
  const change = (patch: Partial<Species>) => onChange({ ...species, ...patch });
  return (
    <>
      <p>
        <a class="button" href={guideHref(species.id)}>
          Go through it step by step
        </a>
      </p>
      <section class="panel form-fields" aria-label="About the species">
        <TextField label="Name" value={species.name} onChange={(name) => change({ name })} />
        <TextField
          label="Description"
          long
          note="Just for you. It isn't shown on the sheet."
          value={species.description ?? ''}
          onChange={(description) => change({ description })}
        />
        <div class="amount">
          <TextField
            label="Creature type"
            hint="creatureType"
            value={species.creatureType}
            onChange={(creatureType) => change({ creatureType })}
          />
          <SelectField label="Size" hint="size" value={species.size} options={SIZES} onChange={(size) => change({ size })} />
          <NumberField label="Speed in feet" hint="speed" value={species.speed} step={5} onChange={(speed) => change({ speed })} />
        </div>
        {species.choices.length > 0 && <Hint id="speciesChoices" of="A pick from a list" />}
        <ItemChoices kind="species" item={species} onChange={(choices) => change({ choices })} />
      </section>
      <FeaturesEditor
        title="Traits"
        one="trait"
        hint="traits"
        // The hint says how many the included ones have.
        note={`What makes them special.${hints ? '' : ' Most species have a few.'}`}
        features={species.features}
        onChange={(features) => change({ features })}
      />
    </>
  );
}
