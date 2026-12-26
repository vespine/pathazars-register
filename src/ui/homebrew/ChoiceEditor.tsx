import { LONGEST_LIST, newInnerId } from '../../homebrew/model';
import type { Choice, Option } from '../../rules/types';
import { AmountField } from './AmountField';
import { Block, RemoveButton, TextField, useFocusNext } from './fields';

export const newOption = (): Option => ({ id: newInnerId(), name: '', text: '' });

/** Kinds whose options are only what he writes. The others follow the rules, so they are only shown. */
const OWN_OPTIONS: Choice['kind'][] = ['plain', 'tool', 'language'];

/** Whether there is anything in it to lose. */
const written = (o: Option): boolean => Boolean(o.name.trim() || o.text?.trim() || o.effects || o.choices);

export function ChoiceEditor(p: {
  id: string;
  choice: Choice;
  /** What it is called while it has no label. */
  placeholder: string;
  onChange(c: Choice): void;
  onRemove(): void;
}) {
  const { choice } = p;
  const { count, options } = choice;
  const focusNext = useFocusNext();
  const setOptions = (next: Option[]) => p.onChange({ ...choice, options: next });
  const steady = Object.keys(count).join() === '1';
  const own = OWN_OPTIONS.includes(choice.kind);
  /** Ids are unique only within the choice. */
  const optionId = (o: Option) => `option-${choice.id}-${o.id}`;
  const addId = `add-option-${choice.id}`;

  return (
    <Block id={p.id} title="A pick from a list" ask={!own || options.some(written)} onRemove={p.onRemove}>
      <TextField
        label="What is being picked"
        placeholder={p.placeholder}
        value={choice.label}
        onChange={(label) => p.onChange({ ...choice, label })}
      />
      <AmountField
        label="How many to pick"
        ways={['number', 'byLevel']}
        value={steady ? count[1]! : { byLevel: count }}
        onChange={(n) => {
          // Only these two ways are offered.
          if (typeof n === 'number') p.onChange({ ...choice, count: { 1: n } });
          else if ('byLevel' in n) p.onChange({ ...choice, count: n.byLevel });
        }}
      />
      {own ? (
        <>
          <ul class="options-edited">
            {options.map((o, i) => {
              const change = (patch: Partial<Option>) =>
                setOptions(options.map((other) => (other === o ? { ...o, ...patch } : other)));
              return (
                <li key={o.id}>
                  <div class="option-edited" id={optionId(o)} role="group" aria-labelledby={`${optionId(o)}-title`}>
                    <div class="block-head">
                      <h5 id={`${optionId(o)}-title`}>Option {i + 1}</h5>
                      <RemoveButton
                        what={o.name.trim() || `Option ${i + 1}`}
                        ask={written(o)}
                        onRemove={() => {
                          setOptions(options.filter((other) => other !== o));
                          focusNext(addId);
                        }}
                      />
                    </div>
                    <TextField label="Name" value={o.name} onChange={(name) => change({ name })} />
                    {choice.kind === 'plain' && (
                      <TextField label="What it does" long value={o.text ?? ''} onChange={(text) => change({ text })} />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {options.length < LONGEST_LIST && (
            <button
              id={addId}
              type="button"
              class="add"
              onClick={() => {
                const o = newOption();
                setOptions([...options, o]);
                focusNext(optionId(o));
              }}
            >
              Add an option
            </button>
          )}
        </>
      ) : (
        <p class="note">{options.map((o) => o.name).join(', ')}</p>
      )}
    </Block>
  );
}
