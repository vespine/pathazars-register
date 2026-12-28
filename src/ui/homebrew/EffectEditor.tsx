import { useRef } from 'preact/hooks';
import { HIGHEST_SCORE, BIGGEST_NUMBER } from '../../homebrew/model';
import type { Ability, Effect, When } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { AmountField } from './AmountField';
import { Block, SelectField, TickBoxes } from './fields';
import { NumberField } from './NumberField';
import { TrainingEditor } from './TrainingEditor';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;
type NumberEffect = Of<'bonus' | 'ability' | 'unarmoredAc'>;
/** Those that the form has fields for. */
export type EditableEffect = NumberEffect | Of<'training'>;
type Target = Of<'bonus'>['target'];
type Which = Target | 'ability' | 'unarmoredAc';

export const WHICH: [Which, string][] = [
  ['ac', 'Armour Class'],
  ['speed', 'Speed'],
  ['initiative', 'Initiative'],
  ['hpMax', 'Hit Point maximum'],
  ['hpPerLevel', 'Hit Points for every level'],
  ['saves', 'All saving throws'],
  ['ability', 'An ability score'],
  ['unarmoredAc', 'Armour Class without armour'],
];

export const WHENS: [When, string][] = [
  ['always', 'All the time'],
  ['armored', 'While wearing armour'],
  ['unarmored', 'While wearing no armour'],
  ['unarmoredNoShield', 'While wearing no armour and no Shield'],
  ['notHeavy', 'Unless wearing Heavy armour'],
];

export const newBonus = (): Of<'bonus'> => ({ kind: 'bonus', target: 'ac', value: 0, when: 'always' });
const newRaise = (): Of<'ability'> => ({ kind: 'ability', ability: 'str', value: 1, max: 20 });
/** To begin with, what everyone has. */
const newArmorClass = (): Of<'unarmoredAc'> => ({ kind: 'unarmoredAc', base: 10, abilities: ['dex'], shield: true });

export const isEditable = (e: Effect): e is EditableEffect =>
  e.kind === 'bonus' || e.kind === 'ability' || e.kind === 'unarmoredAc' || e.kind === 'training';

export function EffectEditor(p: { id: string; effect: EditableEffect; onChange(e: Effect): void; onRemove(): void }) {
  const { effect } = p;
  if (effect.kind === 'training') {
    return (
      <TrainingEditor
        id={p.id}
        training={effect.training}
        onChange={(training) => p.onChange({ kind: 'training', training })}
        onRemove={p.onRemove}
      />
    );
  }
  const unfinished = effect.kind === 'bonus' && effect.value === 0;
  return (
    <Block id={p.id} title="A number bonus" ask={!unfinished} onRemove={p.onRemove}>
      <NumberEffectFields effect={effect} onChange={p.onChange} />
    </Block>
  );
}

function NumberEffectFields({ effect, onChange }: { effect: NumberEffect; onChange(e: Effect): void }) {
  /** What he last had of each kind, in case he goes back. */
  const had = useRef<{ bonus?: Of<'bonus'>; ability?: Of<'ability'>; unarmoredAc?: Of<'unarmoredAc'> }>({});
  const choose = (which: Which) => {
    had.current = { ...had.current, [effect.kind]: effect };
    if (which === 'ability') return onChange(had.current.ability ?? newRaise());
    if (which === 'unarmoredAc') return onChange(had.current.unarmoredAc ?? newArmorClass());
    onChange({ ...(had.current.bonus ?? newBonus()), target: which });
  };
  return (
    <>
      <SelectField
        label="Which number"
        value={effect.kind === 'bonus' ? effect.target : effect.kind}
        options={WHICH}
        onChange={choose}
      />
      {effect.kind === 'bonus' && (
        <>
          <AmountField
            label="How much"
            value={effect.value}
            least={-BIGGEST_NUMBER}
            step={effect.target === 'speed' ? 5 : 1}
            onChange={(value) => onChange({ ...effect, value })}
          />
          <SelectField label="When" value={effect.when ?? 'always'} options={WHENS} onChange={(when) => onChange({ ...effect, when })} />
        </>
      )}
      {effect.kind === 'ability' && (
        <div class="amount">
          <SelectField<Ability>
            label="Which ability"
            value={effect.ability}
            options={ABILITY_NAMES}
            onChange={(ability) => onChange({ ...effect, ability })}
          />
          <NumberField
            label="How much it goes up"
            value={effect.value}
            least={1}
            most={HIGHEST_SCORE}
            onChange={(value) => onChange({ ...effect, value })}
          />
          <NumberField
            label="But never above"
            value={effect.max}
            least={1}
            most={HIGHEST_SCORE}
            onChange={(max) => onChange({ ...effect, max })}
          />
        </div>
      )}
      {effect.kind === 'unarmoredAc' && (
        <>
          <NumberField label="Start from" value={effect.base ?? 10} onChange={(base) => onChange({ ...effect, base })} />
          <TickBoxes
            label="Add these modifiers"
            options={ABILITY_NAMES}
            ticked={effect.abilities}
            onChange={(abilities) => onChange({ ...effect, abilities })}
          />
          <label class="option">
            <input
              type="checkbox"
              checked={effect.shield !== false}
              onChange={(e) => onChange({ ...effect, shield: e.currentTarget.checked })}
            />
            Still works while holding a Shield
          </label>
          <p class="note">The sheet uses this only when it is better than the usual way.</p>
        </>
      )}
    </>
  );
}
