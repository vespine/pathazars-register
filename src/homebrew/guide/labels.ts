// What the guide says beside a trait's name.

import { builtIn } from '../../content';
import type { Feature } from '../../rules/types';
import { HOW_OFTEN, howOftenOf } from './howOften';

const wordsOf = ({ id, name, text }: Feature): string => JSON.stringify([id, name, text]);
const INCLUDED = new Set(builtIn.species.flatMap((s) => s.features).map(wordsOf));

/**
 * Such as "Once a day". undefined when that wouldn't be the whole truth: other limits, or none on a trait
 * whose picks or spells may have their own.
 */
export function oftenNameOf({ tracker, choices, effects, spellcasting, spellsToRead }: Feature): string | undefined {
  const hasMore = choices?.length || spellcasting || spellsToRead || effects?.some((e) => e.kind === 'spells');
  if (!tracker && hasMore) return undefined;
  const often = howOftenOf(tracker);
  return HOW_OFTEN.find((o) => o.id === often)?.name;
}

/** Whether it came with a copy of an included species, and its words are still as they were. */
export const isCopied = (f: Feature): boolean => INCLUDED.has(wordsOf(f));
