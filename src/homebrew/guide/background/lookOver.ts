// The guide's closing remarks, beside what the included backgrounds have. None of them stops him.

import type { Background, Choice } from '../../../rules/types';
import { valueAt } from '../../../rules/types';
import { PURSE } from './shop';

export interface BackgroundRemark {
  id: 'skills' | 'tool' | 'abilities' | 'feat' | 'equipment' | 'nameless';
  text: string;
  /** Where he can change it. */
  step: 1 | 2 | 3 | 4;
  /** A pat on the back, with nothing to change. */
  fine: boolean;
}

/** `rest` goes after how many: 'to raise'. */
interface Counted {
  id: BackgroundRemark['id'];
  step: BackgroundRemark['step'];
  verb: 'gives' | 'has';
  usual: number;
  one: string;
  many: string;
  rest?: string;
}

const SKILLS: Counted = { id: 'skills', step: 2, verb: 'gives', usual: 2, one: 'skill', many: 'skills' };
const TOOLS: Counted = { id: 'tool', step: 2, verb: 'gives', usual: 1, one: 'tool', many: 'tools' };
const ABILITIES: Counted = { id: 'abilities', step: 3, verb: 'has', usual: 3, one: 'ability', many: 'abilities', rest: ' to raise' };
const FEATS: Counted = { id: 'feat', step: 3, verb: 'gives', usual: 1, one: 'knack', many: 'knacks' };

function countRemark({ id, step, verb, usual, one, many, rest = '' }: Counted, n: number): BackgroundRemark {
  const things = (count: number) => `${count} ${count === 1 ? one : many}${rest}`;
  if (n < usual) {
    return { id, step, fine: false, text: `Every included background ${verb} ${things(usual)}. You have ${n === 0 ? 'none yet' : n}.` };
  }
  const beside = `You have ${things(n)}. Every included background ${verb} ${usual}`;
  if (n === usual) return { id, step, fine: true, text: `${beside}.` };
  return { id, step, fine: false, text: `${beside}, so this one may be stronger than your friends’.` };
}

function equipmentRemark(choices: Choice[]): BackgroundRemark {
  const sets = choices.filter((c) => c.kind === 'equipment').flatMap((c) => c.options).filter((o) => o.text?.trim());
  const included = `Every included background gives some things, or ${PURSE} GP.`;
  const remark = { id: 'equipment', step: 4 } as const;
  if (sets.length === 0) return { ...remark, fine: false, text: `There is nothing in the pack yet. ${included}` };
  if (sets.length === 1) return { ...remark, fine: false, text: `There is only one set of things to start with. ${included}` };
  return { ...remark, fine: true, text: 'You can choose what to start with, as with every included background.' };
}

export function lookOverBackground(b: Background): BackgroundRemark[] {
  /** With what he chooses on the sheet, such as a kind of Gaming Set. */
  const chosen = (kind: Choice['kind']) =>
    b.choices.filter((c) => c.kind === kind).reduce((sum, c) => sum + Math.min(valueAt(c.count, 1), c.options.length), 0);
  const boosts = b.choices.find((c) => c.kind === 'abilityBoost');
  const remarks: BackgroundRemark[] = [];
  if (!b.name.trim()) remarks.push({ id: 'nameless', text: 'It has no name yet.', step: 1, fine: false });
  if (b.features.some((f) => !f.name.trim())) {
    remarks.push({ id: 'nameless', text: 'The knack has no name yet.', step: 3, fine: false });
  }
  return [
    ...remarks,
    countRemark(SKILLS, b.skills.length + chosen('skill')),
    countRemark(TOOLS, b.tools.length + chosen('tool')),
    countRemark(ABILITIES, boosts?.options.length ?? 0),
    countRemark(FEATS, b.features.length),
    equipmentRemark(b.choices),
  ];
}
