import { useId } from 'preact/hooks';
import type { SheetFeature } from '../rules/derive';
import type { Tracker } from '../rules/types';
import { FeatureText, PickTexts } from './FeatureText';
import { columnText, hasBoxes, restNotes, shown } from './format';
import { NumberStepper } from './NumberStepper';

/** As far as a counter with no limit goes. */
const HIGHEST_COUNT = 999_999;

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

interface UsesProps {
  tracker: Tracker;
  max: number | null;
  used: number;
  onUse(used: number): void;
}

function Uses(p: UsesProps) {
  const { max } = p;
  if (!hasBoxes(p.tracker, max)) return <Count {...p} />;
  return (
    <fieldset class="uses">
      <legend>{p.tracker.name}</legend>
      <div class="use-boxes">
        {Array.from({ length: max }, (_, i) => {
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
      <small>Tick when used. {restNotes(p.tracker)}</small>
    </fieldset>
  );
}

/** Too many uses for boxes, or a counter. */
function Count({ tracker, max, used, onUse }: UsesProps) {
  const label = tracker.mode === 'counter' ? tracker.name : `${tracker.name} used`;
  return (
    <div class="uses">
      <NumberStepper
        id={useId()}
        label={label}
        less={`Take 1 from ${label}`}
        more={`Add 1 to ${label}`}
        current={used}
        max={max ?? HIGHEST_COUNT}
        total={tracker.max === null ? undefined : shown(max)}
        onChange={onUse}
      />
      <small>{restNotes(tracker)}</small>
    </div>
  );
}
