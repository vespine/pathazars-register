import type { Armor, Training } from '../../rules/types';
import { ABILITY_NAMES } from '../format';
import { useLibrary } from '../LibraryContext';
import { Block, NamesField, TickBoxes } from './fields';

const ARMOR: [Armor['category'] | 'shields', string][] = [
  ['light', 'Light armour'],
  ['medium', 'Medium armour'],
  ['heavy', 'Heavy armour'],
  ['shields', 'Shields'],
];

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
      <TickBoxes
        label="Armour"
        options={ARMOR}
        ticked={[...(t.armor ?? []), ...(t.shields ? (['shields'] as const) : [])]}
        onChange={(ticked) =>
          change({ armor: ticked.filter((a) => a !== 'shields'), shields: ticked.includes('shields') })
        }
      />
      <NamesField label="Weapons" names={t.weapons ?? []} onChange={(weapons) => change({ weapons })} />
      <NamesField label="Tools" names={t.tools ?? []} onChange={(tools) => change({ tools })} />
      <NamesField label="Languages" names={t.languages ?? []} onChange={(languages) => change({ languages })} />
    </Block>
  );
}
