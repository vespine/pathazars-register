import { useId } from 'preact/hooks';

export interface Card<T> {
  value: T;
  name: string;
  about: string;
  /** What to know about this one, such as "The usual one". */
  badge?: string;
}

/** One question, with big cards to answer it. */
export function Cards<T extends string | number>(p: { question: string; note?: string; cards: Card<T>[]; value: T; onChange(value: T): void }) {
  const id = useId();
  return (
    <fieldset class="field guide-question" aria-describedby={p.note && `${id}-note`}>
      <legend>{p.question}</legend>
      {p.note && (
        <p class="note" id={`${id}-note`}>
          {p.note}
        </p>
      )}
      <div class="cards">
        {p.cards.map((c, i) => (
          <label class="card" key={c.value}>
            <input
              type="radio"
              name={id}
              aria-labelledby={`${id}-${i}`}
              aria-describedby={`${id}-${i}-about`}
              checked={c.value === p.value}
              onChange={() => p.onChange(c.value)}
            />
            <span class="card-text">
              <strong id={`${id}-${i}`}>{c.name}</strong>
              {c.badge && <span class="badge">{c.badge}</span>}
              <small id={`${id}-${i}-about`}>{c.about}</small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
