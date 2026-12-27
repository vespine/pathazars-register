import type { Character } from '../character/model';
import { pickedOptions } from '../rules/choices';
import type { Sheet } from '../rules/derive';
import { ChoiceRows } from './ChoiceRows';
import { ContentSelect } from './ContentSelect';
import { PickTexts } from './FeatureText';
import { LONGEST_EQUIPMENT, STEALTH_NOTE, trainingText } from './format';
import { useLibrary } from './LibraryContext';

export function EquipmentPanel(p: {
  character: Character;
  sheet: Sheet;
  onChange(patch: Partial<Character>): void;
  onOpenChoice(key: string): void;
}) {
  const { character: c, onChange } = p;
  const library = useLibrary();
  const { proficiencies, trained } = p.sheet;
  // Something worn without training stays on show, so that he can take it off.
  const armor = library.armor
    .map((a) => ({ ...a, trained: trained.armor.includes(a.category) }))
    .filter((a) => a.trained || a.id === c.armorId)
    .map((a) => ({ id: a.id, name: a.trained ? a.name : `${a.name} (not trained)` }));

  const packages = p.sheet.choices.filter((a) => a.choice.kind === 'equipment');
  const longPackages = packages.flatMap(pickedOptions).filter((o) => (o.text ?? '').length > LONGEST_EQUIPMENT);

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
        {(trained.shields || c.shield) && (
          <label class="option">
            <input type="checkbox" checked={c.shield} onChange={() => onChange({ shield: !c.shield })} />
            {trained.shields ? 'Shield' : 'Shield (not trained)'}
          </label>
        )}
      </div>
      <ChoiceRows choices={packages} onOpen={p.onOpenChoice} />
      <PickTexts picks={longPackages} />
      <dl class="training">
        <Training label="Weapons" text={trainingText('weapons', p.sheet)} />
        <Training label="Armour" text={trainingText('armor', p.sheet)} />
        <Training label="Tools" text={trainingText('tools', p.sheet)} />
        <Training label="Languages" text={proficiencies.languages.join(', ')} />
      </dl>
    </section>
  );
}

function Training(p: { label: string; text: string }) {
  return (
    <div>
      <dt>{p.label}</dt>
      <dd>{p.text || '—'}</dd>
    </div>
  );
}
