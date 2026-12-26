import { useRef, useState } from 'preact/hooks';
import type { Sheet } from '../rules/derive';
import { shown, signed } from './format';

/** The numbers used most in play, with hit points and rests. */
export function NumbersPanel(p: {
  sheet: Sheet;
  onHp(currentHp: number | null): void;
  onRest(kind: 'short' | 'long'): void;
}) {
  const { sheet } = p;
  return (
    <section class="panel numbers" aria-label="Numbers for play">
      <div class="stats">
        <Stat label="Armour Class" value={shown(sheet.ac)} />
        <Stat label="Initiative" value={signed(sheet.initiative)} />
        <Stat
          label="Speed"
          value={sheet.speed === null ? shown(null) : `${sheet.speed} ft`}
          note={sheet.size && `Size: ${sheet.size}`}
        />
        <Stat label="Proficiency Bonus" value={signed(sheet.proficiencyBonus)} />
        <Stat label="Hit Point maximum" value={shown(sheet.hpMax)} />
        <Stat label="Hit Dice" value={shown(sheet.hitDice)} />
      </div>
      <div class="play">
        {sheet.hpMax !== null && sheet.currentHp !== null && (
          <HitPoints current={sheet.currentHp} max={sheet.hpMax} onChange={p.onHp} />
        )}
        <div class="rests">
          <button type="button" onClick={() => p.onRest('short')}>
            Short rest
          </button>
          <button type="button" onClick={() => p.onRest('long')}>
            Long rest
          </button>
        </div>
      </div>
    </section>
  );
}

function Stat(p: { label: string; value: string; note?: string | null }) {
  return (
    <div class="stat" role="group" aria-label={p.label}>
      <span class="stat-value">{p.value}</span>
      <span class="stat-label">{p.label}</span>
      {p.note && <span class="stat-label">{p.note}</span>}
    </div>
  );
}

function HitPoints(p: { current: number; max: number; onChange(currentHp: number | null): void }) {
  // Set while he is typing.
  const [typed, setTyped] = useState<string | null>(null);
  // Typing 15 stores 1 on the way, so an entry that comes to nothing goes back to this.
  const before = useRef(p.current);
  const parse = (text: string) => {
    const n = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
    return n <= p.max ? n : null;
  };
  const set = (hp: number) => p.onChange(hp === p.max ? null : hp);
  const step = (by: number) => {
    setTyped(null);
    set(p.current + by);
  };
  const entered = typed === null ? p.current : parse(typed);
  // A rest or a step can change the number while the box still holds the old one.
  const text = typed !== null && (entered === null || entered === p.current) ? typed : String(p.current);
  const invalid = text.trim() !== '' && parse(text) === null;

  return (
    <div class="hit-points">
      <label for="current-hp">Current hit points</label>
      <div class="stepper">
        <button type="button" class="step" aria-label="Lose 1 hit point" disabled={p.current === 0} onClick={() => step(-1)}>
          −
        </button>
        <input
          id="current-hp"
          class="number"
          type="text"
          inputMode="numeric"
          autocomplete="off"
          aria-invalid={invalid}
          aria-describedby={invalid ? 'current-hp-hint' : undefined}
          value={text}
          onInput={(e) => {
            const { value } = e.currentTarget;
            if (typed === null) before.current = p.current;
            setTyped(value);
            const hp = parse(value);
            if (hp !== null) set(hp);
          }}
          onBlur={() => {
            if (typed !== null && parse(typed) === null) set(before.current);
            setTyped(null);
          }}
        />
        <button type="button" class="step" aria-label="Regain 1 hit point" disabled={p.current === p.max} onClick={() => step(1)}>
          +
        </button>
        <span>of {p.max}</span>
      </div>
      {invalid && (
        <span class="hint" id="current-hp-hint">
          Use a whole number from 0 to {p.max}
        </span>
      )}
    </div>
  );
}
