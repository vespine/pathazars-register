import { useRef, useState } from 'preact/hooks';

/** A number to type, between minus and plus buttons. */
export function NumberStepper(p: {
  id: string;
  label: string;
  /** What the minus and plus buttons do. */
  less: string;
  more: string;
  /** May be above `max`, if the maximum has dropped since. */
  current: number;
  max: number;
  /** The maximum in words, if there is one to show. */
  total?: string;
  onChange(n: number): void;
}) {
  // Set while he is typing.
  const [typed, setTyped] = useState<string | null>(null);
  // Typing 15 stores 1 on the way, so an entry that comes to nothing goes back to this.
  const before = useRef(p.current);
  const parse = (text: string) => {
    const n = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
    return n <= p.max ? n : null;
  };
  const step = (by: number) => {
    setTyped(null);
    p.onChange(p.current + by);
  };
  const entered = typed === null ? p.current : parse(typed);
  // A rest or a step can change the number while the box still holds the old one.
  const text = typed !== null && (entered === null || entered === p.current) ? typed : String(p.current);
  const invalid = entered === null && text.trim() !== '';
  const hintId = `${p.id}-hint`;

  return (
    <div class="number-stepper">
      <label for={p.id}>{p.label}</label>
      <div class="stepper">
        <button type="button" class="step" aria-label={p.less} disabled={p.current === 0} onClick={() => step(-1)}>
          −
        </button>
        <input
          id={p.id}
          class="number"
          type="text"
          inputMode="numeric"
          autocomplete="off"
          aria-invalid={invalid}
          aria-describedby={invalid ? hintId : undefined}
          value={text}
          onInput={(e) => {
            const { value } = e.currentTarget;
            if (typed === null) before.current = p.current;
            setTyped(value);
            const n = parse(value);
            if (n !== null) p.onChange(n);
          }}
          onBlur={() => {
            if (typed !== null && parse(typed) === null) p.onChange(before.current);
            setTyped(null);
          }}
        />
        <button type="button" class="step" aria-label={p.more} disabled={p.current >= p.max} onClick={() => step(1)}>
          +
        </button>
        {p.total !== undefined && <span>of {p.total}</span>}
      </div>
      {invalid && (
        <span class="hint" id={hintId}>
          Use a whole number from 0 to {p.max}
        </span>
      )}
    </div>
  );
}
