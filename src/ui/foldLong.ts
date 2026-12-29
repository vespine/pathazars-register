// Folds long options away, so that a picker with several can be seen at a glance.

import { KEY_SENTENCES } from '../content/srd52/shared/keySentences';
import type { Option } from '../rules/types';

/** In characters. */
const LONG = 200;
/** With fewer long ones than this, all of it is quick to see. */
const SEVERAL = 3;
/** A shorter start says too little: "You gain the following benefits." */
const SHORTEST_START = 60;

export interface Folded {
  /** With only what is in view of its text, if there is a rest. */
  option: Option;
  /** What comes after that. All of the text, if what is in view is from here and there in it. */
  rest?: string;
}

/** The first sentence, and as many more as it takes to say something. */
function startOf(text: string): string {
  for (const { index } of text.matchAll(/[.!?](?=\s|$)/g)) {
    if (index + 1 >= SHORTEST_START) return text.slice(0, index + 1);
  }
  return text;
}

/** The lines above the text itself, such as "Prerequisite: Level 5+ Warlock". */
function headOf(text: string): number {
  let end = 0;
  for (const line of text.split('\n')) {
    if (/[.!?](\s|$)/.test(line)) return end;
    end += line.length + 1;
  }
  return 0;
}

/** What is in view of a long text, and the rest. */
function split(text: string): { start: string; rest: string } {
  const parts = KEY_SENTENCES
    .map((sentence) => ({ from: text.indexOf(sentence), length: sentence.length }))
    .filter(({ from }) => from >= 0)
    .map(({ from, length }) => ({ from, to: from + length }))
    .sort((a, b) => a.from - b.from);
  if (parts.length === 0) {
    const start = startOf(text);
    return { start, rest: text.slice(start.length).trim() };
  }
  const shown = [{ from: 0, to: headOf(text) }].filter(({ to }) => to > 0);
  for (const part of parts) {
    const last = shown.at(-1) ?? { from: 0, to: 0 };
    if (text.slice(last.to, part.from).trim() !== '') shown.push(part);
    else if (shown.length > 0) last.to = part.to;
    else shown.push({ from: 0, to: part.to });
  }
  const start = shown.map(({ from, to }) => text.slice(from, to).trim()).join('\n');
  return { start, rest: shown.length === 1 && shown[0]!.from === 0 ? text.slice(shown[0]!.to).trim() : text };
}

export function foldLong(options: Option[]): Folded[] {
  const isLong = ({ text = '' }: Option) => text.length > LONG;
  if (options.filter(isLong).length < SEVERAL) return options.map((option) => ({ option }));
  return options.map((option) => {
    if (!option.text || !isLong(option)) return { option };
    const { start, rest } = split(option.text);
    return rest ? { option: { ...option, text: start }, rest } : { option };
  });
}
