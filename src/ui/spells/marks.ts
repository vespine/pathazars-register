// What to say of a choice that marks spells he knows already, such as the cantrip of Agonizing Blast, when
// too few of them fit.

import type { ActiveChoice, SheetSpell } from '../../rules/derive';
import { allowedSpells } from '../../rules/spells';
import { valueAt, type Library, type Option, type SpellFilter } from '../../rules/types';
import { stillToChoose } from '../format';

const HIGHEST_LEVEL = 9;
const topOf = ({ max }: SpellFilter): number => (max === 'slots' ? HIGHEST_LEVEL : max);

/** The lists that a spell which this filter allows can come from. */
const listsFor = (filter: SpellFilter, choices: ActiveChoice[]): ActiveChoice[] =>
  choices.filter(({ choice: { kind, spells, book } }) =>
    kind === 'spell' && spells && !book && spells.among !== 'known' && spells.min <= topOf(filter) && topOf(spells) >= filter.min,
  );

/** Why no more of what he knows fits, as far as "Swap one under Warlock cantrips". `key` is of the choice that marks them. */
function noMoreFit(filter: SpellFilter, key: string, fitting: number, choices: ActiveChoice[]): string {
  const item = key.split(':')[0]!;
  const lists = listsFor(filter, choices);
  const swapIn = lists.find((l) => l.key.startsWith(`${item}:`) && !l.key.includes('/')) ?? lists[0];
  const none = `None of your ${fitting > 0 ? 'other ' : ''}${filter.max === 0 ? 'cantrips' : 'spells'} fits.`;
  return swapIn ? `${none} Swap one under ${swapIn.choice.label}` : none;
}

/** What to do when a choice asks for more than the spells he knows that fit. */
export function tooFewFit({ key, choice, count }: ActiveChoice, choices: ActiveChoice[]): string | undefined {
  const fitting = choice.options.length;
  if (choice.spells?.among !== 'known' || fitting >= count) return undefined;
  const lists = listsFor(choice.spells, choices);
  // More may come, and those that fit already are there to pick.
  if (lists.some(stillToChoose)) return fitting === 0 ? 'Choose the other spells first.' : undefined;
  const words = noMoreFit(choice.spells, key, fitting, choices);
  if (lists.length === 0) return words;
  const within = choices.find((a) => key.startsWith(`${a.key}/`));
  const option = within?.choice.options.find((o) => key.startsWith(`${within.key}/${o.id}/`));
  return option ? `${words}, or take ${option.name} back.` : `${words}.`;
}

/**
 * How many times an option that marks a spell he knows can be of use, and what to say then. undefined if it
 * marks none, or while he still has spells to choose that may fit.
 */
export function mostOfUse(
  option: Option, within: ActiveChoice, level: number, spells: SheetSpell[], choices: ActiveChoice[], library: Library,
): { most: number; why: string } | undefined {
  const mark = option.choices?.find((c) => c.spells?.among === 'known');
  const each = mark ? valueAt(mark.count, level) : 0;
  if (!mark || each === 0) return undefined;
  const filter = mark.spells!;
  const lists = listsFor(filter, choices);
  if (lists.length === 0 || lists.some(stillToChoose)) return undefined;
  const known = new Set(spells.map((s) => s.spell.id));
  const fitting = allowedSpells(filter, { level, highestSlot: HIGHEST_LEVEL, book: new Set(), known }, library.spells).length;
  return { most: Math.floor(fitting / each), why: `${noMoreFit(filter, within.key, fitting, choices)} first.` };
}
