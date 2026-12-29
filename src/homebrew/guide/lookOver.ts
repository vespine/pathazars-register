// The guide's closing remarks, beside what the included species have. None of them stops him.

import type { Feature, Species } from '../../rules/types';
import { IDEAS } from './ideas';

export interface Remark {
  id: 'count' | 'nameless' | 'limit' | 'speed';
  text: string;
  /** The trait it is about. */
  featureId?: string;
  /** A pat on the back, with nothing to change. */
  fine: boolean;
}

/** Such as 1d6 or d8, but not d20, which any ordinary roll uses. */
const DICE = /\b\d*d(?!20\b)\d+\b/;
/** Those of ours that roll dice all the time, such as Claws, are meant to. */
const OUR_TEXTS = new Set(IDEAS.map((i) => i.text));

function countRemark(n: number): Remark {
  const traits = `${n === 0 ? 'no' : n} ${n === 1 ? 'trait' : 'traits'}`;
  const included = 'The included species have 3 to 5';
  if (n < 3) return { id: 'count', text: `You have ${traits} so far. ${included}.`, fine: false };
  if (n <= 5) return { id: 'count', text: `You have ${traits}. ${included}.`, fine: true };
  return { id: 'count', text: `You have ${traits}. ${included}, so this one may be stronger than your friends’.`, fine: false };
}

const lacksLimit = (f: Feature): boolean => DICE.test(f.text) && !f.tracker && !OUR_TEXTS.has(f.text);

export function lookOver({ features, speed }: Species): Remark[] {
  const remarks = [countRemark(features.length)];
  for (const f of features) {
    if (!f.name.trim()) remarks.push({ id: 'nameless', text: 'One trait has no name yet.', featureId: f.id, fine: false });
  }
  for (const f of features) {
    if (!lacksLimit(f)) continue;
    // A blank name reads as it does on the sheet.
    const text = `${f.name.trim() || 'Unnamed trait'} rolls dice and can be used all the time. Strong things usually have a limit.`;
    remarks.push({ id: 'limit', text, featureId: f.id, fine: false });
  }
  if (speed < 25 || speed > 35) {
    remarks.push({ id: 'speed', text: 'The included species have a Speed of 30 or 35.', fine: false });
  }
  return remarks;
}
