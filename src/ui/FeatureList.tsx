import type { SheetFeature } from '../rules/derive';
import type { Tracker } from '../rules/types';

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
            .map(({ key, feature, tracker }) => (
              <div class="feature" key={key}>
                <details>
                  <summary>{feature.name}</summary>
                  <p class="feature-text">{feature.text}</p>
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

function Uses(p: { tracker: Tracker; max: number; used: number; onUse(used: number): void }) {
  const { name, shortRest, longRest } = p.tracker;
  const notes = [
    shortRest !== 0 && `Short rest restores ${shortRest}.`,
    longRest !== 0 && `Long rest restores ${longRest}.`,
  ].filter(Boolean);
  return (
    <fieldset class="uses">
      <legend>{name}</legend>
      <div class="use-boxes">
        {Array.from({ length: p.max }, (_, i) => {
          const spent = i < p.used;
          // Boxes fill from the left, so each tap spends or restores exactly one use.
          return (
            <label class="use" key={i}>
              <input
                type="checkbox"
                aria-label={`Use ${i + 1} spent`}
                checked={spent}
                onChange={() => p.onUse(p.used + (spent ? -1 : 1))}
              />
            </label>
          );
        })}
      </div>
      <small>Tick when used. {notes.join(' ')}</small>
    </fieldset>
  );
}
