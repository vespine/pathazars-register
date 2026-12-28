import { useState } from 'preact/hooks';
import { LONGEST_LIST, newInnerId } from '../../homebrew/model';
import { canAddOptionBack } from '../../homebrew/usualParts';
import type { Choice, Option } from '../../rules/types';
import { useLibrary } from '../LibraryContext';
import { AmountField } from './AmountField';
import { choiceRules, optionExtras, spellChoiceLines } from './describe';
import { Block, RemoveButton, TextField, useFocusNext } from './fields';
import { KeptLines } from './KeptPart';

export const newOption = (): Option => ({ id: newInnerId(), name: '', text: '' });

/** Kinds whose options are only what he writes. The others follow the rules, so they are only shown. */
const OWN_OPTIONS: Choice['kind'][] = ['plain', 'tool', 'language'];

/** More options than this are folded away at first, so that he can get past them. */
const MOST_SHOWN = 8;

/** Whether there is anything in it to lose. */
const written = (o: Option): boolean => Boolean(o.name.trim() || o.text?.trim() || !canAddOptionBack(o));

/** How many to pick, which may go up with level. */
export function CountField(p: { label: string; count: Choice['count']; onChange(count: Choice['count']): void }) {
  const steady = Object.keys(p.count).join() === '1';
  return (
    <AmountField
      label={p.label}
      ways={['number', 'byLevel']}
      value={steady ? p.count[1]! : { byLevel: p.count }}
      onChange={(n) => {
        // Only these two ways are offered.
        if (typeof n === 'number') p.onChange({ 1: n });
        else if ('byLevel' in n) p.onChange(n.byLevel);
      }}
    />
  );
}

export function ChoiceEditor(p: {
  id: string;
  choice: Choice;
  /** What it is called while it has no label. */
  placeholder: string;
  /** The form can't make another like it. */
  forGood: boolean;
  onChange(c: Choice): void;
  onRemove(): void;
}) {
  const { choice } = p;
  const { options } = choice;
  const { skills, classes } = useLibrary();
  const [folded, setFolded] = useState(options.length > MOST_SHOWN);
  const focusNext = useFocusNext();
  const setOptions = (next: Option[]) => p.onChange({ ...choice, options: next });
  const own = OWN_OPTIONS.includes(choice.kind);
  /** Ids are unique only within the choice. */
  const optionId = (o: Option) => `option-${choice.id}-${o.id}`;
  const addId = `add-option-${choice.id}`;
  const subclass = choice.kind === 'subclass';
  const extras = new Map(options.map((o) => [o, optionExtras(o, skills, options)]));
  const anyExtras = [...extras.values()].some((lines) => lines.length > 0);

  return (
    <Block
      id={p.id}
      title={subclass ? 'Subclass choice' : 'A pick from a list'}
      ask={!own || options.some(written)}
      forGood={p.forGood}
      onRemove={p.onRemove}
    >
      <TextField
        label="What is being picked"
        placeholder={p.placeholder}
        value={choice.label}
        onChange={(label) => p.onChange({ ...choice, label })}
      />
      {/* Nobody has more than one subclass. */}
      {!subclass && (
        <CountField label="How many to pick" count={choice.count} onChange={(count) => p.onChange({ ...choice, count })} />
      )}
      {choiceRules(choice).map((rule) => (
        <p class="note" key={rule}>
          {rule}
        </p>
      ))}
      {choice.kind === 'spell' && <KeptLines lines={spellChoiceLines(choice, classes)} />}
      {anyExtras && (
        <p class="note">Some options do more than their words say. That part is kept, but it can't be changed here.</p>
      )}
      {own && folded ? (
        <>
          <p class="note">{options.map((o) => o.name.trim() || 'Not named yet').join(', ')}</p>
          <button
            type="button"
            class="add"
            onClick={() => {
              setFolded(false);
              focusNext(optionId(options[0]!));
            }}
          >
            Show all {options.length} options
          </button>
        </>
      ) : own ? (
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
                        forGood={!canAddOptionBack(o)}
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
                    {extras.get(o)!.map((line, n) => (
                      <p class="note" key={n}>
                        {line}
                      </p>
                    ))}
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
        <>
          {options.length > 0 && <p class="note">{options.map((o) => o.name).join(', ')}</p>}
          {options.flatMap((o) =>
            extras.get(o)!.map((line, n) => (
              <p class="note" key={`${o.id}-${n}`}>
                {o.name}: {line}
              </p>
            )),
          )}
        </>
      )}
    </Block>
  );
}
