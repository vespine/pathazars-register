// Fields for a number that its danger gives, unless he sets it himself.

import { useId, useRef, useState } from 'preact/hooks';
import type { HintId } from '../../homebrew/hints';
import { readRoll } from '../../monsters/roll';
import { Hint } from '../homebrew/Hints';
import { NumberField } from '../homebrew/NumberField';

const blankNote = (given: string) => `Leave it blank for ${given}.`;

export const OwnNumberField = (p: {
  id?: string;
  label: string;
  hint?: HintId;
  value: number | undefined;
  /** What it is without his own. */
  given: string;
  least?: number;
  most: number;
  onChange(n: number | undefined): void;
}) => (
  <NumberField
    id={p.id}
    label={p.label}
    note={blankNote(p.given)}
    hint={p.hint}
    value={p.value ?? null}
    least={p.least}
    most={p.most}
    step={0}
    onChange={p.onChange}
    onBlank={() => p.onChange(undefined)}
  />
);

/**
 * Dice, or a plain number. As in `NumberField`, what was typed stays as it is, but only a good roll is handed on:
 * anything else is explained, and what was there before he began typing is put back.
 */
export function OwnRollField(p: {
  id?: string;
  label: string;
  hint?: HintId;
  value: string | undefined;
  given: string;
  onChange(roll: string | undefined): void;
}) {
  const ownId = useId();
  const id = p.id ?? ownId;
  const [typed, setTyped] = useState<string | null>(null);
  const before = useRef(p.value);
  const isGood = (text: string) => text.trim() === '' || readRoll(text) !== null;
  const enter = (text: string) => {
    if (typed === null) before.current = p.value;
    setTyped(text);
    const next = isGood(text) ? text.trim() || undefined : before.current;
    if (next !== p.value) p.onChange(next);
  };
  const text = typed ?? p.value ?? '';
  const invalid = !isGood(text);
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      <input
        id={id}
        type="text"
        autocomplete="off"
        maxLength={40}
        aria-invalid={invalid}
        aria-describedby={`${id}-note`}
        value={text}
        onInput={(e) => enter(e.currentTarget.value)}
        onBlur={() => !invalid && setTyped(null)}
      />
      {invalid ? (
        <span class="hint" id={`${id}-note`}>
          Use dice such as 2d6 + 3, or a plain number
        </span>
      ) : (
        <p class="note" id={`${id}-note`}>
          {blankNote(p.given)}
        </p>
      )}
      {p.hint && <Hint id={p.hint} of={p.label} />}
    </div>
  );
}
