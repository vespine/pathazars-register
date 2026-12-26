import type { ActiveChoice } from '../rules/derive';
import { pickedText } from './format';

/** Choices already made, or begun. Tapping one opens it again. */
export function ChoiceRows(p: { choices: ActiveChoice[]; onOpen(key: string): void }) {
  const made = p.choices.filter((a) => a.chosen.length > 0);
  if (made.length === 0) return null;
  return (
    <ul class="rows">
      {made.map((a) => (
        <li key={a.key}>
          <button type="button" class="row" onClick={() => p.onOpen(a.key)}>
            <span>
              <small>{a.choice.label}</small> <span class="row-value">{pickedText(a)}</span>
            </span>{' '}
            <span class="row-action">Change</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
