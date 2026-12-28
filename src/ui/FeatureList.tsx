import type { SheetFeature } from '../rules/derive';
import { FeatureText, PickTexts } from './FeatureText';
import { columnText } from './format';
import { Uses } from './Uses';

export function FeatureList(p: { features: SheetFeature[]; onUse(trackerKey: string, used: number): void }) {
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
            .map(({ key, feature, column, picks, tracker }) => (
              <div class="feature" key={key}>
                <details>
                  <summary>
                    {feature.name}
                    {column && <> <small>{columnText(column)}</small></>}
                  </summary>
                  <FeatureText text={feature.text} />
                  <PickTexts picks={picks} />
                </details>
                {feature.tracker && tracker && (
                  <Uses tracker={feature.tracker} {...tracker} onUse={(used) => p.onUse(tracker.key, used)} />
                )}
              </div>
            ))}
        </div>
      ))}
    </section>
  );
}
