import { useContext, useId } from 'preact/hooks';
import type { SheetFeature, TrackerNow } from '../rules/derive';
import { OnlyNumbers } from './boxes';
import { hasBoxes, restNotes, shown } from './format';
import { NumberStepper } from './NumberStepper';

/** As far as a counter with no limit goes. */
const HIGHEST_COUNT = 999_999;

interface UsesProps {
  tracker: TrackerNow;
  max: number | null;
  used: number;
  onUse(used: number): void;
  /** What a box is called. */
  boxName?(n: number): string;
  /** Goes below. What each rest gives back, when missing. */
  note?: string;
}

/** Boxes to tick as something is used, or a number when there are too many. */
export function Uses(p: UsesProps) {
  const { max, boxName = (n) => `Use ${n} spent` } = p;
  if (useContext(OnlyNumbers) || !hasBoxes(p.tracker, max)) return <Count {...p} />;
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
                aria-label={boxName(i + 1)}
                checked={spent}
                onChange={() => p.onUse(p.used + (spent ? -1 : 1))}
              />
            </label>
          );
        })}
      </div>
      <small>{p.note ?? `Tick when used. ${restNotes(p.tracker)}`}</small>
    </fieldset>
  );
}

/** The uses of a feature, if it has any. */
export const FeatureUses = ({ of: { feature, tracker }, onUse }: { of: SheetFeature; onUse(key: string, used: number): void }) =>
  feature.tracker && tracker ? (
    <Uses tracker={feature.tracker} {...tracker} onUse={(used) => onUse(tracker.key, used)} />
  ) : null;

/** Too many uses for boxes, or a counter. */
function Count({ tracker, max, used, onUse, note }: UsesProps) {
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
      <small>{note ?? restNotes(tracker)}</small>
    </div>
  );
}
