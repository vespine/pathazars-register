import { useId } from 'preact/hooks';
import { HOW_OFTEN, type HowOften } from '../../homebrew/guide/howOften';

const FEW_MEANS = '2 times at level 1, and more as you go up levels. A Long Rest gives them all back.';
const OTHER = { id: 'other', name: 'Something else', about: 'You say how many, and what each rest gives back.' } as const;

type Answer = HowOften | 'other';

const ANSWERS: { id: Answer; name: string; about: string; like?: string }[] = [
  ...HOW_OFTEN.map(({ id, name, when, like }) => ({ id, name, about: when, like })),
  OTHER,
];

/** How often a trait can be used, each answer with what it is for. `good` is the one that suits it. */
export function HowOftenField<T extends Answer>(p: { value: T; offered: T[]; good?: HowOften; onChange(answer: T): void }) {
  const id = useId();
  return (
    <fieldset class="field">
      <legend>How often</legend>
      <div class="options how-often">
        {ANSWERS.filter((a) => p.offered.includes(a.id as T)).map((a) => (
          <label class="option" key={a.id}>
            <input
              type="radio"
              name={id}
              aria-labelledby={`${id}-${a.id}`}
              aria-describedby={`${id}-${a.id}-about`}
              checked={a.id === p.value}
              onChange={() => p.onChange(a.id as T)}
            />
            <span class="option-text">
              <span id={`${id}-${a.id}`}>{a.name}</span>
              {a.id === p.good && <span class="badge">Good for this</span>}
              <small id={`${id}-${a.id}-about`}>
                {a.about}
                {a.like && <> <em>{a.like}</em></>}
                {a.id === 'few' && `\n${FEW_MEANS}`}
              </small>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
