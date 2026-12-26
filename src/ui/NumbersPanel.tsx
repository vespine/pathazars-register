import type { Sheet } from '../rules/derive';
import { shown, signed } from './format';
import { NumberStepper } from './NumberStepper';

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
          <NumberStepper
            id="current-hp"
            label="Current hit points"
            less="Lose 1 hit point"
            more="Regain 1 hit point"
            current={sheet.currentHp}
            max={sheet.hpMax}
            total={String(sheet.hpMax)}
            onChange={(hp) => p.onHp(hp === sheet.hpMax ? null : hp)}
          />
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
