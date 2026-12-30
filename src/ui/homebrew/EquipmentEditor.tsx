import { lettered, letterOf, MOST_SETS, newSet } from '../../homebrew/backgroundParts';
import type { Option } from '../../rules/types';
import { RemoveButton, TextField, useFocusNext } from './fields';
import { Hint } from './Hints';

/** Packages to choose between. Each is only called A, B and so on. */
export function EquipmentEditor(p: { note: string; options: Option[]; onChange(options: Option[]): void }) {
  const { options, onChange } = p;
  const focusNext = useFocusNext();
  const setOptions = (next: Option[]) => onChange(lettered(next));
  const fieldId = (o: Option) => `equipment-${o.id}`;
  return (
    <section class="panel form-fields" aria-labelledby="equipment-title">
      <h2 id="equipment-title">Starting equipment</h2>
      <p class="note">{p.note}</p>
      <Hint id="equipment" of="Starting equipment" />
      {options.map((o, i) => (
        <div class="with-remove" key={o.id}>
          <TextField
            id={fieldId(o)}
            label={`Choice ${letterOf(i, o)}`}
            long
            value={o.text ?? ''}
            onChange={(text) => setOptions(options.map((other) => (other === o ? { ...o, text } : other)))}
          />
          <RemoveButton
            what={`Choice ${letterOf(i, o)}`}
            ask={Boolean(o.text?.trim())}
            onRemove={() => {
              setOptions(options.filter((other) => other !== o));
              focusNext('add-equipment');
            }}
          />
        </div>
      ))}
      {options.length < MOST_SETS && (
        <button
          id="add-equipment"
          type="button"
          class="add"
          onClick={() => {
            const o = newSet();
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
