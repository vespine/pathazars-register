import { useId, useRef, useState } from 'preact/hooks';
import type { HintId } from '../../homebrew/hints';
import { BIGGEST_NUMBER } from '../../homebrew/model';
import { Hint } from './Hints';

/** With the proper minus sign, as the sheet writes it. */
const written = (n: number | null): string => (n === null ? '' : String(n).replace('-', '−'));

/**
 * A whole number to type. What was typed stays as it is. Only good numbers are handed on: anything
 * else is explained, and the number from before he began typing is put back.
 */
export function NumberField(p: {
  id?: string;
  label: string;
  note?: string;
  hint?: HintId;
  /** null shows as blank. */
  value: number | null;
  least?: number;
  most?: number;
  /** What the plus and minus buttons add and take. With 0 there are no buttons. */
  step?: number;
  onChange(n: number): void;
  /** Without this, a blank field goes back to the number it had. */
  onBlank?(): void;
}) {
  const { value, least = 0, most = BIGGEST_NUMBER, step = 1 } = p;
  const ownId = useId();
  const id = p.id ?? ownId;
  const hintId = `${id}-hint`;
  /** What he typed, kept until he leaves the field, or longer if it needs mending. */
  const [typed, setTyped] = useState<string | null>(null);
  const before = useRef(value);

  const parse = (text: string): number | null => {
    const n = /^[+−-]?\d+$/.test(text.trim()) ? Number(text.replace('−', '-')) : NaN;
    // Adding 0 makes -0 a plain 0.
    return n >= least && n <= most ? n + 0 : null;
  };
  const handOn = (n: number | null) => {
    if (n === value) return;
    if (n === null) p.onBlank?.();
    else p.onChange(n);
  };
  const enter = (text: string) => {
    if (typed === null) before.current = value;
    setTyped(text);
    handOn(text.trim() === '' && p.onBlank ? null : (parse(text) ?? before.current));
  };
  const nudge = (by: number) => {
    setTyped(null);
    handOn(Math.min(Math.max((value ?? 0) + by, least), most));
  };

  const text = typed ?? written(value);
  const invalid = text.trim() !== '' && parse(text) === null;
  const input = (
    <input
      id={id}
      class="number"
      type="text"
      inputMode="numeric"
      autocomplete="off"
      aria-invalid={invalid}
      aria-describedby={invalid ? hintId : p.note && `${id}-note`}
      value={text}
      onInput={(e) => enter(e.currentTarget.value)}
      onBlur={() => !invalid && setTyped(null)}
    />
  );
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      {step === 0 ? (
        input
      ) : (
        <div class="stepper">
          <button
            type="button"
            class="step"
            aria-label={`Take ${step} from ${p.label}`}
            disabled={(value ?? 0) <= least}
            onClick={() => nudge(-step)}
          >
            −
          </button>
          {input}
          <button
            type="button"
            class="step"
            aria-label={`Add ${step} to ${p.label}`}
            disabled={(value ?? 0) >= most}
            onClick={() => nudge(step)}
          >
            +
          </button>
        </div>
      )}
      {invalid && (
        <span class="hint" id={hintId}>
          Use a whole number from {written(least)} to {most}
        </span>
      )}
      {p.note && (
        <p class="note" id={`${id}-note`}>
          {p.note}
        </p>
      )}
      {p.hint && <Hint id={p.hint} of={p.label} />}
    </div>
  );
}
