import { useState } from 'preact/hooks';
import { parseScore, type Character } from '../character/model';
import type { Sheet } from '../rules/derive';
import type { Ability } from '../rules/types';
import { Dialog } from './Dialog';
import { ABILITY_NAMES, shown, signed } from './format';

type Scores = Character['baseScores'];

const STANDARD_SET: Record<Ability, number> = { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 };

export const scoreFieldId = (ability: Ability) => `score-${ability}`;

export function AbilityPanel(p: {
  baseScores: Scores;
  abilities: Sheet['abilities'];
  /** The class's suggested scores, if there is a class. */
  suggested: Record<Ability, number> | undefined;
  onChange(baseScores: Scores): void;
}) {
  const [asking, setAsking] = useState(false);
  const fillStandard = () => p.onChange({ ...(p.suggested ?? STANDARD_SET) });
  const anyFilled = Object.values(p.baseScores).some((score) => score !== null);

  return (
    <section class="panel abilities" aria-labelledby="abilities-title">
      <h2 id="abilities-title">Abilities</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Ability</th>
            <th scope="col">Score</th>
            <th scope="col">Total</th>
            <th scope="col">Mod</th>
            <th scope="col">Save</th>
          </tr>
        </thead>
        <tbody>
          {ABILITY_NAMES.map(([id, name]) => {
            const { score, mod, save, saveProficient } = p.abilities[id];
            return (
              <tr key={id}>
                <th scope="row">{name}</th>
                <td>
                  <ScoreInput
                    id={scoreFieldId(id)}
                    label={`${name} score`}
                    value={p.baseScores[id]}
                    onChange={(value) => p.onChange({ ...p.baseScores, [id]: value })}
                  />
                </td>
                <td>{shown(score)}</td>
                <td class="big">{signed(mod)}</td>
                <td>
                  {signed(save)}
                  {saveProficient && <Proficient />}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p class="note">
        Total includes boosts. <span aria-hidden="true">●</span> means proficient.
      </p>
      <button type="button" onClick={() => (anyFilled ? setAsking(true) : fillStandard())}>
        Use standard set
      </button>
      {asking && (
        <Dialog
          title="Replace the scores you've entered?"
          onClose={() => setAsking(false)}
          buttons={(close) => (
            <>
              <button type="button" onClick={close}>
                Keep mine
              </button>
              <button
                type="button"
                class="primary"
                onClick={() => {
                  fillStandard();
                  close();
                }}
              >
                Replace
              </button>
            </>
          )}
        />
      )}
    </section>
  );
}

export function Proficient() {
  return (
    <span class="proficient">
      <span aria-hidden="true">●</span>
      <span class="visually-hidden">proficient</span>
    </span>
  );
}

/** A skill with Expertise has this as well as the mark for proficiency. */
export function Expert() {
  return (
    <span class="expert">
      <span aria-hidden="true">★</span>
      <span class="visually-hidden">Expertise</span>
    </span>
  );
}

function ScoreInput(p: { id: string; label: string; value: number | null; onChange(value: number | null): void }) {
  const [typed, setTyped] = useState('');
  // What he typed stays while it still matches the stored score, so 99 can be seen and mended.
  const text = parseScore(typed) === p.value ? typed : String(p.value ?? '');
  const invalid = text.trim() !== '' && p.value === null;
  const hintId = `${p.id}-hint`;
  return (
    <>
      <input
        id={p.id}
        class="number"
        type="text"
        inputMode="numeric"
        autocomplete="off"
        aria-label={p.label}
        aria-invalid={invalid}
        aria-describedby={invalid ? hintId : undefined}
        value={text}
        onInput={(e) => {
          setTyped(e.currentTarget.value);
          p.onChange(parseScore(e.currentTarget.value));
        }}
      />
      {invalid && (
        <span class="hint" id={hintId}>
          Use a whole number from 1 to 20
        </span>
      )}
    </>
  );
}
