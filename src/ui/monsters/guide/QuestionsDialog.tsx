import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { DAMAGE_CARDS, OFTEN_CARDS } from '../../../monsters/guide/cards';
import type { Often } from '../../../monsters/guide/parts';
import type { DamageType } from '../../../monsters/model';
import { Dialog } from '../../Dialog';
import { Cards } from '../../homebrew/guide/Cards';

/** A few short questions, one at a time. */
export function QuestionsDialog(p: {
  title: string;
  questions: string[];
  /** The one that is shown, from 0. */
  at: number;
  onAt(at: number): void;
  /** What the last button is called. */
  done: string;
  onDone(): void;
  onClose(): void;
  children: ComponentChildren;
}) {
  const { questions, at } = p;
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(at);
  useLayoutEffect(() => {
    if (shown.current === at) return;
    shown.current = at;
    // The button he used may be gone, and the new question is read from its top.
    heading.current!.focus();
    heading.current!.closest('.dialog-content')!.scrollTop = 0;
  }, [at]);
  return (
    <Dialog
      title={p.title}
      head={questions.length > 1 && <p class="note">Question {at + 1} of {questions.length}</p>}
      onClose={p.onClose}
      buttons={(close) => (
        <>
          {at === 0 ? (
            <button type="button" onClick={close}>
              Cancel
            </button>
          ) : (
            <button type="button" onClick={() => p.onAt(at - 1)}>
              Back
            </button>
          )}
          {at < questions.length - 1 ? (
            <button type="button" class="primary" onClick={() => p.onAt(at + 1)}>
              Next
            </button>
          ) : (
            <button
              type="button"
              class="primary"
              onClick={() => {
                close();
                p.onDone();
              }}
            >
              {p.done}
            </button>
          )}
        </>
      )}
    >
      <div class="own-idea">
        <h3 ref={heading} tabIndex={-1}>
          {questions[at]}
        </h3>
        {p.children}
      </div>
    </Dialog>
  );
}

/** Cards that answer a question with one tap, and go on to the next. */
export function TapToAnswer<T extends string>(p: {
  cards: { value: T; name: string; about: string; badge?: string }[];
  value: T | undefined;
  onPick(value: T): void;
}) {
  return (
    <div class="cards">
      {p.cards.map(({ value, name, about, badge }) => (
        <button
          type="button"
          class="card"
          key={value}
          aria-label={name}
          aria-describedby={`answer-${value}`}
          aria-pressed={p.value === value}
          onClick={() => p.onPick(value)}
        >
          <span class="card-text">
            <strong>{name}</strong>
            {badge && <span class="badge">{badge}</span>}
            <small id={`answer-${value}`}>
              {badge && <span class="visually-hidden">{badge}. </span>}
              {about}
            </small>
          </span>
        </button>
      ))}
    </div>
  );
}

/** All 13, each explained. */
export const KindOfHurt = ({ value, usual, onPick }: { value: DamageType | undefined; usual?: DamageType; onPick(value: DamageType): void }) => (
  <TapToAnswer
    cards={DAMAGE_CARDS.map((c) => ({ ...c, badge: c.value === usual ? 'The usual one' : undefined }))}
    value={value}
    onPick={onPick}
  />
);

/** `good` is the one that suits it. Three times a day is only offered to what has that already, from the form. */
export function HowOften({ value, good, onChange }: { value: Often; good?: 'always' | Often; onChange(value: Often): void }) {
  const cards = OFTEN_CARDS.filter((c) => c.value !== 'three' || value === 'three');
  return (
    <Cards
      question="How often can it do that?"
      cards={cards.map((c) => ({ ...c, badge: c.value === good ? 'Good for this' : undefined }))}
      value={value ?? 'always'}
      onChange={(next) => onChange(next === 'always' ? undefined : next)}
    />
  );
}
