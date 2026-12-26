import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { HIGHEST_LEVEL } from '../../homebrew/model';
import type { Ability, Amount, ByLevel } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { SelectField } from './fields';
import { NumberField } from './NumberField';

type Way = 'none' | 'number' | 'proficiencyBonus' | 'ability' | 'perLevel' | 'byLevel';

const WAYS: [Way, string][] = [
  ['number', 'A number'],
  ['proficiencyBonus', 'Your Proficiency Bonus'],
  ['ability', 'An ability modifier'],
  ['perLevel', 'A number for every level'],
  ['byLevel', 'Different at different levels'],
];

const LEVELS = Array.from({ length: HIGHEST_LEVEL }, (_, i) => i + 1);

/** A place for each level, to fill in where something changes. */
export function LevelGrid(p: { children(level: number): ComponentChildren }) {
  return (
    <>
      <p class="note">Fill in only the levels where it changes.</p>
      <div class="level-grid">{LEVELS.map(p.children)}</div>
    </>
  );
}

/** The table without this level, or with a new value for it. */
export function withLevel<T>(table: Record<number, T>, level: number, value?: T): Record<number, T> {
  const { [level]: _, ...rest } = table;
  return value === undefined ? rest : { ...rest, [level]: value };
}

const fromLevel1 = (n: number): { byLevel: ByLevel } => ({ byLevel: n === 0 ? {} : { 1: n } });

function wayOf(a: Amount | null): Way {
  if (a === null) return 'none';
  if (typeof a === 'number') return 'number';
  if ('byLevel' in a) return 'byLevel';
  if ('proficiencyBonus' in a) return 'proficiencyBonus';
  return 'perLevel' in a ? 'perLevel' : 'ability';
}

/** A number, or how to work one out. A plain 0 shows as blank: nothing filled in yet. */
export function AmountField(p: {
  id?: string;
  label: string;
  /** null only with `none`. */
  value: Amount | null;
  least?: number;
  step?: number;
  /** The ways offered; all of them when missing. */
  ways?: Way[];
  /** One more way, which has no amount. */
  none?: { words: string; onChoose(): void };
  onChange(a: Amount): void;
}) {
  const { least = 0, step = 1, onChange } = p;
  // Kept here, because {1: 2} could be meant either way, and must not change while he is filling it in.
  const [way, setWay] = useState(() => wayOf(p.value));
  const value = way === 'byLevel' && typeof p.value === 'number' ? fromLevel1(p.value) : p.value;
  /** What he last had in each way, in case he goes back. */
  const had = useRef<Partial<Record<Way, Amount>>>({});

  const start = (next: Exclude<Way, 'none'>): Amount => {
    switch (next) {
      case 'number':
        return 0;
      case 'proficiencyBonus':
        return { proficiencyBonus: true };
      case 'ability':
        // An ability that gives uses should give at least one.
        return { ability: 'str', min: least < 0 ? 0 : 1 };
      case 'perLevel':
        return { perLevel: 0 };
      case 'byLevel':
        return fromLevel1(typeof had.current.number === 'number' ? had.current.number : 0);
    }
  };
  const change = (next: Way) => {
    if (value !== null) had.current[way] = value;
    setWay(next);
    if (next === 'none') p.none?.onChoose();
    else onChange(had.current[next] ?? start(next));
  };

  const offered = WAYS.filter(([w]) => w === way || !p.ways || p.ways.includes(w));
  return (
    <div class="amount">
      <SelectField
        id={p.id}
        label={p.label}
        value={way}
        options={p.none ? [['none', p.none.words], ...offered] : offered}
        onChange={change}
      />
      {typeof value === 'number' && (
        <NumberField label="Number" value={value || null} least={least} step={step} onChange={onChange} onBlank={() => onChange(0)} />
      )}
      {typeof value === 'object' && value !== null && 'ability' in value && (
        <>
          <SelectField<Ability>
            label="Which ability"
            value={value.ability}
            options={ABILITY_NAMES}
            onChange={(ability) => onChange({ ...value, ability })}
          />
          <NumberField label="At least" value={value.min} least={least} onChange={(min) => onChange({ ...value, min })} />
        </>
      )}
      {typeof value === 'object' && value !== null && 'perLevel' in value && (
        <NumberField
          label="For each level"
          value={value.perLevel || null}
          least={least}
          onChange={(perLevel) => onChange({ perLevel })}
          onBlank={() => onChange({ perLevel: 0 })}
        />
      )}
      {typeof value === 'object' && value !== null && 'byLevel' in value && (
        <div class="wide">
          <LevelGrid>
            {(level) => (
              <NumberField
                key={level}
                label={`Level ${level}`}
                value={value.byLevel[level] ?? null}
                least={least}
                step={0}
                onChange={(n) => onChange({ byLevel: withLevel(value.byLevel, level, n) })}
                onBlank={() => onChange({ byLevel: withLevel(value.byLevel, level) })}
              />
            )}
          </LevelGrid>
        </div>
      )}
    </div>
  );
}
