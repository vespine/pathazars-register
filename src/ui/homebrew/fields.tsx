// The plain fields that the forms are made of.

import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { HintId } from '../../homebrew/hints';
import { LONGEST_LIST, LONGEST_NAME, LONGEST_TEXT } from '../../homebrew/model';
import { Dialog } from '../Dialog';
import { Hint } from './Hints';

/** One line, or with `long` a box that grows. */
export function TextField(p: {
  id?: string;
  label: string;
  value: string;
  long?: boolean;
  note?: string;
  hint?: HintId;
  /** What is used while it is blank. */
  placeholder?: string;
  onChange(value: string): void;
}) {
  const ownId = useId();
  const id = p.id ?? ownId;
  const maxLength = p.long ? LONGEST_TEXT : LONGEST_NAME;
  const shared = {
    id,
    maxLength,
    value: p.value,
    placeholder: p.placeholder,
    'aria-describedby': p.note && `${id}-note`,
    // Some on-screen keyboards can go past maxLength.
    onInput: (e: { currentTarget: { value: string } }) => p.onChange(e.currentTarget.value.slice(0, maxLength)),
  };
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      {p.long ? <textarea rows={3} {...shared} /> : <input type="text" autocomplete="off" {...shared} />}
      {p.note && (
        <p class="note" id={`${id}-note`}>
          {p.note}
        </p>
      )}
      {p.hint && <Hint id={p.hint} of={p.label} />}
    </div>
  );
}

/** Names with commas between them, such as tools. What was typed stays while he is typing it. */
export function NamesField(p: { label: string; note?: string; hint?: HintId; names: string[]; onChange(names: string[]): void }) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const parse = (text: string) =>
    text.split(',').map((name) => name.trim().slice(0, LONGEST_NAME)).filter(Boolean).slice(0, LONGEST_LIST);
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      <input
        id={id}
        type="text"
        autocomplete="off"
        aria-describedby={`${id}-note`}
        value={typed ?? p.names.join(', ')}
        onInput={(e) => {
          setTyped(e.currentTarget.value);
          p.onChange(parse(e.currentTarget.value));
        }}
        onBlur={() => setTyped(null)}
      />
      <p class="note" id={`${id}-note`}>
        {p.note ?? 'Put a comma between them.'}
      </p>
      {p.hint && <Hint id={p.hint} of={p.label} />}
    </div>
  );
}

export function SelectField<T extends string>(p: {
  id?: string;
  label: string;
  value: T;
  /** A value that is not among these, from a file, is offered as it is. */
  options: (readonly [value: T, words: string])[];
  note?: string;
  hint?: HintId;
  onChange(value: T): void;
}) {
  const ownId = useId();
  const id = p.id ?? ownId;
  const known = p.options.some(([value]) => value === p.value);
  return (
    <div class="field">
      <label for={id}>{p.label}</label>
      <select id={id} value={p.value} aria-describedby={p.note && `${id}-note`} onChange={(e) => p.onChange(e.currentTarget.value as T)}>
        {!known && <option value={p.value}>{p.value || 'Not chosen'}</option>}
        {p.options.map(([value, words]) => (
          <option key={value} value={value}>
            {words}
          </option>
        ))}
      </select>
      {p.note && (
        <p class="note" id={`${id}-note`}>
          {p.note}
        </p>
      )}
      {p.hint && <Hint id={p.hint} of={p.label} />}
    </div>
  );
}

/** In the order that they are listed. Any that this version doesn't list are kept, and come last. */
export const inOrder = <T extends string>(listed: T[], picked: T[]): T[] =>
  [...listed.filter((v) => picked.includes(v)), ...picked.filter((v) => !listed.includes(v))];

/** Boxes to tick. The ticked ones are handed on in the order they are listed. */
export function TickBoxes<T extends string>(p: {
  label: string;
  note?: string;
  hint?: HintId;
  options: (readonly [value: T, words: string])[];
  ticked: T[];
  /** No more than this many. */
  most?: number;
  onChange(ticked: T[]): void;
}) {
  const id = useId();
  const full = p.most !== undefined && p.ticked.length >= p.most;
  const listed = p.options.map(([value]) => value);
  const toggle = (value: T) => {
    const next = p.ticked.includes(value) ? p.ticked.filter((t) => t !== value) : [...p.ticked, value];
    p.onChange(inOrder(listed, next));
  };
  return (
    <fieldset class="field" aria-describedby={p.note && `${id}-note`}>
      <legend>{p.label}</legend>
      {p.note && (
        <p class="note" id={`${id}-note`}>
          {p.note}
        </p>
      )}
      {p.hint && <Hint id={p.hint} of={p.label} />}
      <div class="ticks">
        {p.options.map(([value, words]) => {
          const ticked = p.ticked.includes(value);
          return (
            <label class="option" key={value}>
              <input type="checkbox" checked={ticked} disabled={full && !ticked} onChange={() => toggle(value)} />
              {words}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

interface Removal {
  /** There is something to lose. */
  ask: boolean;
  /** It came with a copy, and the form can't make another. Always asks. */
  forGood?: boolean;
  onRemove(): void;
}

/** Asks first if there is something to lose. */
export function RemoveButton(p: Removal & { what: string }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" class="danger" aria-label={`Remove: ${p.what}`} onClick={() => (p.ask || p.forGood ? setAsking(true) : p.onRemove())}>
        Remove
      </button>
      {asking && (
        <Dialog
          title={`Remove “${p.what}”?`}
          onClose={() => setAsking(false)}
          buttons={(close) => (
            <>
              <button type="button" onClick={close}>
                Keep it
              </button>
              <button
                type="button"
                class="danger"
                onClick={() => {
                  close();
                  p.onRemove();
                }}
              >
                Remove
              </button>
            </>
          )}
        >
          <p>
            {p.forGood
              ? "You can't add this back here. To get it again, copy the original again."
              : 'What you put in it will be gone.'}
          </p>
        </Dialog>
      )}
    </>
  );
}

/** A titled part of a form that can be taken out. */
export function Block(p: Removal & { id?: string; title: string; children: ComponentChildren }) {
  const titleId = useId();
  return (
    <div class="block" role="group" id={p.id} aria-labelledby={titleId}>
      <div class="block-head">
        <h4 id={titleId}>{p.title}</h4>
        <RemoveButton what={p.title} ask={p.ask} forGood={p.forGood} onRemove={p.onRemove} />
      </div>
      {p.children}
    </div>
  );
}

/**
 * Gives back a function that moves the focus once the change just made is on the page: to the element
 * with this id or, if it is not a control, to the answer already chosen or the first field in it.
 */
export function useFocusNext(): (id: string) => void {
  const next = useRef<string | null>(null);
  useLayoutEffect(() => {
    const target = next.current && document.getElementById(next.current);
    if (!target) return;
    next.current = null;
    const controls = 'input, select, textarea, button';
    const control = target.matches(controls)
      ? target
      : (target.querySelector<HTMLElement>('input[type=radio]:checked') ?? target.querySelector<HTMLElement>('input, select, textarea'));
    control?.focus();
  });
  return (id) => void (next.current = id);
}
