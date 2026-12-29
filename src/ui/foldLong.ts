// Folds long options away, so that a picker with several can be seen at a glance.

import type { Option } from '../rules/types';

/** In characters. */
const LONG = 200;
/** With fewer long ones than this, all of it is quick to see. */
const SEVERAL = 3;
/** A shorter start says too little: "You gain the following benefits." */
const SHORTEST_START = 60;

export interface Folded {
  /** With only the start of its text, if there is a rest. */
  option: Option;
  rest?: string;
}

/** The first sentence, and as many more as it takes to say something. */
function startOf(text: string): string {
  for (const { index } of text.matchAll(/[.!?](?=\s|$)/g)) {
    if (index + 1 >= SHORTEST_START) return text.slice(0, index + 1);
  }
  return text;
}

export function foldLong(options: Option[]): Folded[] {
  const isLong = ({ text = '' }: Option) => text.length > LONG;
  if (options.filter(isLong).length < SEVERAL) return options.map((option) => ({ option }));
  return options.map((option) => {
    if (!option.text || !isLong(option)) return { option };
    const start = startOf(option.text);
    const rest = option.text.slice(start.length).trim();
    return rest ? { option: { ...option, text: start }, rest } : { option };
  });
}
