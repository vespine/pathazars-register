import { maxAmount } from '../../rules/amounts';
import type { Tracker } from '../../rules/types';
import { AmountField } from './AmountField';
import { Block, SelectField, TextField } from './fields';
import { NumberField } from './NumberField';

type Restored = Tracker['shortRest'];

/** Uses to tick off, or a counter that moves freely. */
export function TrackerEditor(p: { id: string; tracker: Tracker; onChange(t: Tracker): void; onRemove(): void }) {
  const { tracker: t } = p;
  const change = (patch: Partial<Tracker>) => p.onChange({ ...t, ...patch });
  const counter = t.mode === 'counter';
  const max = maxAmount(t.max);
  return (
    <Block id={p.id} title={counter ? 'A counter' : 'Limited uses'} ask onRemove={p.onRemove}>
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
      <TextField label="Name on the sheet" value={t.name} onChange={(name) => change({ name })} />
    </Block>
  );
}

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

function RestField(p: { rest: string; counter: boolean; value: Restored; onChange(value: Restored): void }) {
  const way = p.value === 'all' ? 'all' : p.value === 0 ? 'none' : 'some';
  const restored: Record<Way, Restored> = { none: 0, some: 1, all: 'all' };
  return (
    <div class="rest-field">
      <SelectField
        label={p.counter ? `A ${p.rest}` : `A ${p.rest} gives back`}
        value={way}
        options={p.counter ? COUNTER : USES}
        onChange={(next) => p.onChange(restored[next])}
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
