import type { ActiveChoice } from '../rules/derive';
import { isSettled, pickedText, runsShortText } from './format';

/** Choices already made, or begun, and those with nothing left to pick. Tapping one opens it again. */
export function ChoiceRows(p: { choices: ActiveChoice[]; onOpen(key: string): void }) {
  const made = p.choices.filter(isSettled);
  if (made.length === 0) return null;
  return (
    <ul class="rows">
      {made.map((a) => (
        <li key={a.key}>
          <button type="button" class="row" onClick={() => p.onOpen(a.key)}>
            <span>
              <small>{a.choice.label}</small> <span class="row-value">{a.count === 0 ? runsShortText(a) : pickedText(a)}</span>
            </span>{' '}
            <span class="row-action">{a.count === 0 ? 'Look' : 'Change'}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
