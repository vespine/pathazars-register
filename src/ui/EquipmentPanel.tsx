import type { Character } from '../character/model';
import { library } from '../content';
import type { Sheet } from '../rules/derive';
import type { ClassDef } from '../rules/types';
import { ChoiceRows } from './ChoiceRows';
import { ContentSelect } from './ContentSelect';
import { STEALTH_NOTE } from './format';

export function EquipmentPanel(p: {
  character: Character;
  sheet: Sheet;
  cls: ClassDef | undefined;
  onChange(patch: Partial<Character>): void;
  onOpenChoice(key: string): void;
}) {
  const { character: c, cls, onChange } = p;
  const { proficiencies } = p.sheet;
  // Something worn without training stays on show, so that he can take it off.
  const armor = library.armor
    .map((a) => ({ ...a, trained: !cls || cls.armor.includes(a.category) }))
    .filter((a) => a.trained || a.id === c.armorId)
    .map((a) => ({ id: a.id, name: a.trained ? a.name : `${a.name} (not trained)` }));
  const shieldTrained = !cls || cls.shields;

  return (
    <section class="panel" aria-labelledby="equipment-title">
      <h2 id="equipment-title">Equipment and training</h2>
      <div class="worn">
        <ContentSelect
          id="armor"
          label="Armour worn"
          none="None"
          value={c.armorId}
          items={armor}
          note={p.sheet.stealthDisadvantage && STEALTH_NOTE}
          onChange={(armorId) => onChange({ armorId })}
        />
        {(shieldTrained || c.shield) && (
          <label class="option">
            <input type="checkbox" checked={c.shield} onChange={() => onChange({ shield: !c.shield })} />
            {shieldTrained ? 'Shield' : 'Shield (not trained)'}
          </label>
        )}
      </div>
      <ChoiceRows choices={p.sheet.choices.filter((a) => a.choice.kind === 'equipment')} onOpen={p.onOpenChoice} />
      <dl class="training">
        <Training label="Weapons" items={proficiencies.weapons} />
        <Training label="Armour" items={proficiencies.armor} />
        <Training label="Tools" items={proficiencies.tools} />
        <Training label="Languages" items={proficiencies.languages} />
      </dl>
    </section>
  );
}

function Training(p: { label: string; items: string[] }) {
  return (
    <div>
      <dt>{p.label}</dt>
      <dd>{p.items.join(', ') || '—'}</dd>
    </div>
  );
}
