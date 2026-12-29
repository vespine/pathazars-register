import type { Subclass } from '../../rules/types';
import { ContentSelect } from '../ContentSelect';
import { useLibrary } from '../LibraryContext';
import { TextField } from './fields';
import { Hint } from './Hints';
import { ItemChoices } from './ItemChoices';
import { LevelTable } from './LevelTable';
import { useMissingClass, WhenPicked } from './missingClass';

export function SubclassForm({ subclass, onChange }: { subclass: Subclass; onChange(s: Subclass): void }) {
  const { classes } = useLibrary();
  const change = (patch: Partial<Subclass>) => onChange({ ...subclass, ...patch });
  const missing = useMissingClass(subclass.classId);
  return (
    <>
      <section class="panel form-fields" aria-label="About the subclass">
        <TextField label="Name" value={subclass.name} onChange={(name) => change({ name })} />
        <TextField
          label="Description"
          long
          note="Shown where you choose a subclass. It isn't shown on the sheet."
          value={subclass.description ?? ''}
          onChange={(description) => change({ description })}
        />
        <ContentSelect
          id="subclass-of"
          label="Which class it belongs to"
          none="Not chosen"
          value={subclass.classId || null}
          items={classes}
          note={
            missing ? (
              `It belongs to ${missing}. Choose another class, or load a backup that has it.`
            ) : (
              <WhenPicked cls={classes.find((c) => c.id === subclass.classId)} />
            )
          }
          onChange={(classId) => change({ classId: classId ?? '' })}
        >
          <Hint id="parentClass" of="Which class it belongs to" />
        </ContentSelect>
        <ItemChoices kind="subclass" item={subclass} onChange={(choices) => change({ choices })} />
      </section>
      <LevelTable
        hint="subclass"
        note="Tap a feature to change it. Most subclasses start at level 3."
        features={subclass.features}
        onChange={(features) => change({ features })}
      />
    </>
  );
}
