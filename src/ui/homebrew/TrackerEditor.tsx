import { useRef, useState } from 'preact/hooks';
import { howOftenOf, trackerFor } from '../../homebrew/guide/howOften';
import { maxAmount } from '../../rules/amounts';
import type { Restored, Tracker } from '../../rules/types';
import { AmountField } from './AmountField';
import { Block, SelectField, TextField } from './fields';
import { restSteps } from './describe';
import { HowOftenField } from './HowOftenField';
import { KeptLines } from './KeptPart';
import { NumberField } from './NumberField';

type Rest = Tracker['shortRest'];

/** Uses to tick off, or a counter that moves freely. */
export function TrackerEditor(p: {
  id: string;
  tracker: Tracker;
  placeholder: string;
  onChange(t: Tracker): void;
  onRemove(): void;
}) {
  const { tracker: t } = p;
  const change = (patch: Partial<Tracker>) => p.onChange({ ...t, ...patch });
  const counter = t.mode === 'counter';
  const max = maxAmount(t.max);
  // Its note can't be changed here, and doesn't matter to which answer he gives.
  const answer = howOftenOf({ ...t, note: undefined });
  const [other, setOther] = useState(() => howOftenOf(t) === null);
  /** What he had under "Something else", in case he goes back. */
  const had = useRef<Limits | null>(null);
  const choose = (next: 'few' | 'once' | 'other') => {
    setOther(next === 'other');
    if (next === 'other') {
      if (had.current) change(had.current);
      return;
    }
    if (other) had.current = limitsOf(t);
    if (next !== answer) change(limitsOf(trackerFor(next)!));
  };
  const value = other || answer === null || answer === 'always' ? 'other' : answer;

  return (
    <Block id={p.id} title={counter ? 'A counter' : 'Limited uses'} ask forGood={t.note !== undefined} onRemove={p.onRemove}>
      {!counter && <HowOftenField value={value} offered={['few', 'once', 'other']} onChange={choose} />}
      {(counter || value === 'other') && (
        <>
          {counter ? (
            <AmountField
              label="The most it can reach"
              none={{ words: 'No limit', onChoose: () => change({ max: null }) }}
              value={max}
              onChange={(next) => change({ max: next })}
            />
          ) : (
            // Only a counter can be without a limit, but a file might say otherwise.
            <AmountField label="How many" value={max ?? 0} onChange={(next) => change({ max: next })} />
          )}
          <div class="pair">
            <RestField rest="Short Rest" counter={counter} value={t.shortRest} onChange={(shortRest) => change({ shortRest })} />
            <RestField rest="Long Rest" counter={counter} value={t.longRest} onChange={(longRest) => change({ longRest })} />
          </div>
          <TextField label="Name on the sheet" placeholder={p.placeholder} value={t.name} onChange={(name) => change({ name })} />
        </>
      )}
      {t.note !== undefined && <KeptLines lines={[`Its note on the sheet: ${t.note}`]} />}
    </Block>
  );
}

type Limits = Pick<Tracker, 'max' | 'shortRest' | 'longRest'>;
const limitsOf = ({ max, shortRest, longRest }: Tracker): Limits => ({ max, shortRest, longRest });

type Way = 'none' | 'some' | 'all';

const USES: [Way, string][] = [
  ['none', 'None'],
  ['some', 'Some of them'],
  ['all', 'All of them'],
];
const COUNTER: [Way, string][] = [
  ['none', 'Leaves it alone'],
  ['some', 'Takes some off'],
  ['all', 'Sets it back to 0'],
];

function RestField(p: { rest: string; counter: boolean; value: Rest; onChange(value: Restored): void }) {
  const label = p.counter ? `A ${p.rest}` : `A ${p.rest} gives back`;
  /** The last number, in case he goes back to it. */
  const some = useRef(1);
  if (typeof p.value === 'object') {
    return (
      <div class="rest-field">
        <KeptLines lines={[`${label}${p.counter ? ' takes off' : ''}: ${restSteps(p.value.byLevel)}.`]} />
      </div>
    );
  }
  const way = p.value === 'all' ? 'all' : p.value === 0 ? 'none' : 'some';
  if (way === 'some') some.current = p.value as number;
  return (
    <div class="rest-field">
      <SelectField
        label={label}
        value={way}
        options={p.counter ? COUNTER : USES}
        onChange={(next) => p.onChange(next === 'all' ? 'all' : next === 'none' ? 0 : some.current)}
      />
      {typeof p.value === 'number' && p.value !== 0 && (
        <NumberField
          label={p.counter ? `How many a ${p.rest} takes off` : `How many a ${p.rest} gives back`}
          value={p.value}
          least={1}
          onChange={p.onChange}
        />
      )}
    </div>
  );
}
