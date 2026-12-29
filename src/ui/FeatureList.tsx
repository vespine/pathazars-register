import type { SheetFeature } from '../rules/derive';
import { FeatureText, PickTexts } from './FeatureText';
import { columnText } from './format';
import { ReadSpells } from './spells/ReadSpells';
import { goToSpells } from './spells/SpellsPanel';
import { FeatureUses } from './Uses';

export function FeatureList(p: {
  features: SheetFeature[];
  /** Those whose uses are in the Spells panel instead. */
  withSpells: SheetFeature[];
  onUse(trackerKey: string, used: number): void;
}) {
  // Features of one source arrive together.
  const sources = [...new Set(p.features.map((f) => f.sourceName))];
  return (
    <section class="panel" aria-labelledby="features-title">
      <h2 id="features-title">Features</h2>
      {sources.length === 0 && <p>These appear as you choose a species, class and background.</p>}
      {sources.map((source) => (
        <div class="feature-group" key={source}>
          <h3>{source}</h3>
          {p.features
            .filter((f) => f.sourceName === source)
            .map((f) => (
              <div class="feature" key={f.key}>
                <details>
                  <summary>
                    {f.feature.name}
                    {f.column && <> <small>{columnText(f.column)}</small></>}
                  </summary>
                  <FeatureText text={f.feature.text} />
                  <PickTexts picks={f.picks} />
                  <ReadSpells ids={f.feature.spellsToRead ?? []} />
                </details>
                {p.withSpells.includes(f) ? (
                  <button type="button" class="row to-spells" onClick={goToSpells}>
                    Uses: under Spells.
                  </button>
                ) : (
                  <FeatureUses of={f} onUse={p.onUse} />
                )}
              </div>
            ))}
        </div>
      ))}
    </section>
  );
}
