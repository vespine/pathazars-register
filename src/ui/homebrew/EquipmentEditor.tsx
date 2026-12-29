import { newInnerId } from '../../homebrew/model';
import type { Option } from '../../rules/types';
import { RemoveButton, TextField, useFocusNext } from './fields';
import { Hint } from './Hints';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Packages to choose between. Each is only called A, B and so on. */
export function EquipmentEditor(p: { note: string; options: Option[]; onChange(options: Option[]): void }) {
  const { options, onChange } = p;
  const focusNext = useFocusNext();
  const setOptions = (next: Option[]) => onChange(next.map((o, i) => ({ ...o, name: LETTERS[i] ?? o.name })));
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
