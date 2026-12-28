// Whether uses are drawn as boxes to tick or as a number, for the whole of a sheet.

import { createContext } from 'preact';
import type { Sheet } from '../rules/derive';
import { hasBoxes } from './format';

/** Far more than any real character has. Homebrew from elsewhere can ask for thousands, which would take too long to draw. */
const MOST_ON_A_SHEET = 600;

/** Whether everything on the sheet is a number, as there would be too many boxes. */
export function tooManyBoxes({ features, castings, spells }: Sheet): boolean {
  const counts = [
    ...features.map(({ feature, tracker }) => (tracker && hasBoxes(feature.tracker ?? {}, tracker.max) ? tracker.max : 0)),
    ...castings.flatMap((c) => c.slots.map(({ max }) => (hasBoxes({}, max) ? max : 0))),
    ...spells.map(({ free }) => (typeof free === 'object' && hasBoxes({}, free.max) ? free.max : 0)),
  ];
  return counts.reduce((sum, n) => sum + n, 0) > MOST_ON_A_SHEET;
}

/** What `tooManyBoxes` says of the sheet this is on. */
export const OnlyNumbers = createContext(false);
