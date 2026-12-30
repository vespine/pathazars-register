// One thing that a monster has or does, in the whole form.

import type { ComponentChildren } from 'preact';
import { DAMAGE_CARDS, OFTEN_CARDS } from '../../monsters/guide/cards';
import { asKind, attackFor } from '../../monsters/guide/parts';
import { FARTHEST, HIGHEST_BONUS, present, type Attack, type DamageType, type Part } from '../../monsters/model';
import type { Numbers } from '../../monsters/numbers';
import { leavesDcOff } from '../../monsters/page';
import type { Ability } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { Block, RemoveButton, SelectField, TextField, useFocusNext } from '../homebrew/fields';
import { NumberField } from '../homebrew/NumberField';
import { MonsterMeans } from './guide/MonsterMeans';
import { OwnNumberField, OwnRollField } from './OwnFields';

/** The whole of it, to open the form at. */
export const partElementId = ({ id }: Pick<Part, 'id'>) => `part-${id}`;
/** The field that takes the focus when it is new. */
export const partNameId = (part: Pick<Part, 'id'>) => `${partElementId(part)}-name`;

const OFTEN = OFTEN_CARDS.map(({ value, name }) => [value, name] as const);
const WHO: [Attack['kind'], string][] = [
  ['melee', 'One of them, close up'], ['ranged', 'One of them, far away'], ['area', 'Everybody in an area'],
];
const HURTS = DAMAGE_CARDS.map(({ value, about }) => [value, `${value}: ${about}`] as const);
const SHARES: [Attack['share'], string][] = [['small', 'A small one'], ['usual', 'The usual'], ['big', 'A big one']];
type Area = NonNullable<Attack['area']>;
const SHAPES: [Area['shape'], string][] = [['around', 'All round it'], ['cone', 'A cone'], ['line', 'A line']];

const withSign = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);

export function PartEditor(p: {
  part: Part;
  /** What it is called without a name, such as "trait". */
  what: string;
  numbers: Numbers;
  onChange(part: Part): void;
  onRemove(): void;
  /** More buttons, beside the one that removes it. */
  actions: ComponentChildren;
}) {
  const { part, onChange } = p;
  const { attack, often, ...rest } = part;
  const focusNext = useFocusNext();
  const name = part.name.trim() || 'Not named yet';
  const attackId = `${partElementId(part)}-attack`;
  const addId = `${attackId}-add`;
  return (
    <div id={partElementId(part)} class="panel feature-editor" role="group" tabIndex={-1} aria-label={name}>
      <TextField id={partNameId(part)} label="Name" value={part.name} onChange={(next) => onChange({ ...part, name: next })} />
      <TextField
        label="What it says"
        long
        note={leavesDcOff(part.text) ? `After “DC” its page puts in the number that goes with the danger, now ${p.numbers.dc}. You can write your own there.` : undefined}
        value={part.text}
        onChange={(text) => onChange({ ...part, text })}
      />
      <SelectField
        label="How often"
        hint="often"
        value={often ?? 'always'}
        options={OFTEN}
        onChange={(next) => onChange({ ...rest, ...(attack && { attack }), ...(next !== 'always' && { often: next }) })}
      />
      {attack ? (
        <AttackEditor
          id={attackId}
          attack={attack}
          numbers={p.numbers}
          onChange={(next) => onChange({ ...part, attack: next })}
          onRemove={() => {
            onChange({ ...rest, ...(often && { often }) });
            // The focus can't stay on a button that has gone.
            focusNext(addId);
          }}
        />
      ) : (
        <button
          id={addId}
          type="button"
          class="add"
          onClick={() => {
            onChange({ ...part, attack: attackFor('close', 'Bludgeoning', often) });
            focusNext(attackId);
          }}
        >
          It hurts somebody
        </button>
      )}
      <MonsterMeans part={part} what={p.what} numbers={p.numbers} />
      <div class="toolbar feature-actions">
        {p.actions}
        <RemoveButton what={name} ask={Boolean(part.name.trim() || part.text.trim() || attack)} onRemove={p.onRemove} />
      </div>
    </div>
  );
}

function AttackEditor(p: { id: string; attack: Attack; numbers: Numbers; onChange(attack: Attack): void; onRemove(): void }) {
  const { attack: a, numbers } = p;
  const change = (patch: Partial<Attack>) => p.onChange({ ...a, ...patch });
  const { own: _, ...withoutOwn } = a;
  const setOwn = (patch: NonNullable<Attack['own']>) => {
    const own = present({ ...a.own, ...patch });
    p.onChange(Object.keys(own).length > 0 ? { ...a, own } : withoutOwn);
  };
  const { average, dice } = numbers.damage(withoutOwn);
  const area: Area = a.area ?? attackFor('around', a.damageType, undefined).area!;
  return (
    <Block id={p.id} title="The attack" ask onRemove={p.onRemove}>
      <div class="amount">
        <SelectField label="Who it hurts" value={a.kind} options={WHO} onChange={(kind) => p.onChange(asKind(a, kind))} />
        <SelectField label="Kind of hurt" value={a.damageType} options={HURTS} onChange={(damageType: DamageType) => change({ damageType })} />
        <SelectField
          label="How much"
          hint={a.kind === 'area' ? 'area' : 'share'}
          value={a.share}
          options={SHARES}
          onChange={(share) => change({ share })}
        />
        {a.kind === 'area' ? (
          <>
            <SelectField label="Shape" value={area.shape} options={SHAPES} onChange={(shape) => change({ area: { ...area, shape } })} />
            <NumberField label="How far, in feet" value={area.feet} most={FARTHEST} step={5} onChange={(feet) => change({ area: { ...area, feet } })} />
            <SelectField
              label="Saving throw"
              value={a.save ?? 'dex'}
              options={ABILITY_NAMES}
              onChange={(save: Ability) => change({ save })}
            />
          </>
        ) : (
          <NumberField
            label={a.kind === 'melee' ? 'Reach in feet' : 'Range in feet'}
            value={a.reach ?? attackFor(a.kind === 'melee' ? 'close' : 'far', a.damageType, undefined).reach!}
            most={FARTHEST}
            step={5}
            onChange={(reach) => change({ reach })}
          />
        )}
        <OwnRollField label="Damage" hint="damage" value={a.own?.dice} given={dice || String(average)} onChange={(own) => setOwn({ dice: own })} />
        {a.kind === 'area' ? (
          <OwnNumberField label="DC" value={a.own?.dc} given={String(numbers.dc)} most={HIGHEST_BONUS} onChange={(dc) => setOwn({ dc })} />
        ) : (
          <OwnNumberField
            label="To hit"
            value={a.own?.toHit}
            given={withSign(numbers.toHit)}
            least={-HIGHEST_BONUS}
            most={HIGHEST_BONUS}
            onChange={(toHit) => setOwn({ toHit })}
          />
        )}
      </div>
    </Block>
  );
}
