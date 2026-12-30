// A little tougher, a little softer: what each nudge has done to its numbers.

import type { Attack, Monster, Nudge } from '../model';
import { numbersOf, type Numbers } from '../numbers';

export type NudgeId = keyof Monster['nudges'];

interface NudgeWords {
  id: NudgeId;
  question: string;
  less: string;
  more: string;
  /** The number that it changes. */
  says(numbers: Numbers): string;
}

const USUAL_HIT: Attack = { kind: 'melee', damageType: 'Bludgeoning', share: 'usual' };

export const NUDGES: NudgeWords[] = [
  { id: 'tough', question: 'How tough is it?', less: 'Weaker', more: 'Tougher', says: (n) => `Hit Points ${n.hitPoints.average}` },
  { id: 'hits', question: 'How hard does it hit?', less: 'Hits softer', more: 'Hits harder', says: (n) => `A usual hit does ${n.damage(USUAL_HIT).average}` },
  { id: 'armor', question: 'How hard is it to hit?', less: 'Easier to hit', more: 'Harder to hit', says: (n) => `Armor Class ${n.armorClass}` },
];

export const withNudge = (m: Monster, id: NudgeId, nudge: Nudge): Monster => ({ ...m, nudges: { ...m.nudges, [id]: nudge } });

/** Such as "Hit Points 45, was 38". */
export function nudgeSays(m: Monster, { id, says }: NudgeWords): string {
  const now = says(numbersOf(m));
  if (m.nudges[id] === 0) return now;
  return `${now}, was ${/\d+$/.exec(says(numbersOf(withNudge(m, id, 0))))![0]}`;
}
