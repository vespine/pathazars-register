import type { HintId } from '../../homebrew/hints';
import type { Armor, Training } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { useLibrary } from '../LibraryContext';
import { Block, NamesField, TickBoxes } from './fields';

export const ARMOR: [Armor['category'] | 'shields', string][] = [
  ['light', 'Light armour'],
  ['medium', 'Medium armour'],
  ['heavy', 'Heavy armour'],
  ['shields', 'Shields'],
];

/** Kinds of armour, with Shields beside them. */
export function ArmorTicks(p: {
  hint?: HintId;
  armor: Armor['category'][];
  shields: boolean;
  onChange(change: { armor: Armor['category'][]; shields: boolean }): void;
}) {
  return (
    <TickBoxes
      label="Armour"
      hint={p.hint}
      options={ARMOR}
      ticked={[...p.armor, ...(p.shields ? (['shields'] as const) : [])]}
      onChange={(ticked) => p.onChange({ armor: ticked.filter((a) => a !== 'shields'), shields: ticked.includes('shields') })}
    />
  );
}

export function TrainingEditor(p: { id: string; training: Training; onChange(t: Training): void; onRemove(): void }) {
  const { training: t } = p;
  const { skills } = useLibrary();
  const change = (patch: Training) => p.onChange({ ...t, ...patch });
  const any = Object.values(t).some((v) => (Array.isArray(v) ? v.length > 0 : v));
  return (
    <Block id={p.id} title="Training" ask={any} onRemove={p.onRemove}>
      <TickBoxes
        label="Skills"
        options={skills.map((s) => [s.id, s.name] as const)}
        ticked={t.skills ?? []}
        onChange={(ticked) => change({ skills: ticked })}
      />
      <TickBoxes
        label="Saving throws"
        options={ABILITY_NAMES}
        ticked={t.saves ?? []}
        onChange={(saves) => change({ saves })}
      />
      <ArmorTicks armor={t.armor ?? []} shields={t.shields ?? false} onChange={change} />
      <NamesField label="Weapons" names={t.weapons ?? []} onChange={(weapons) => change({ weapons })} />
      <NamesField label="Tools" names={t.tools ?? []} onChange={(tools) => change({ tools })} />
      <NamesField label="Languages" names={t.languages ?? []} onChange={(languages) => change({ languages })} />
    </Block>
  );
}
