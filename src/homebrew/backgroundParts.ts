// The parts of a background that are choices on the sheet, written the same way by the form and the guide.

import { abilityOptions } from '../content/srd52/shared/abilities';
import type { Ability, Background, Choice, Option } from '../rules/types';
import { newInnerId } from './model';

/** What these choices are like when he first fills them in. The label follows the background's name. */
const START = {
  // 2 and 1, or 1 each.
  abilityBoost: { label: '', count: { 1: 3 }, maxEach: 2, kind: 'abilityBoost' },
  equipment: { label: '', count: { 1: 1 }, kind: 'equipment' },
} satisfies Record<string, Omit<Choice, 'id' | 'options'>>;
type Part = keyof typeof START;

export const partOf = (b: Background, kind: Part): Choice | undefined => b.choices.find((c) => c.kind === kind);

/** The choice stays once made, even with no options, so that its id never changes. */
export function withOptions(b: Background, kind: Part, options: Option[]): Background {
  const old = partOf(b, kind);
  const choices = old
    ? b.choices.map((c) => (c === old ? { ...old, options } : c))
    : [...b.choices, { id: newInnerId(), ...START[kind], options }];
  return { ...b, choices };
}

/** One that is there already stays as it is, even if this version doesn't know it. */
export function withAbilities(b: Background, ids: Ability[]): Background {
  const had = partOf(b, 'abilityBoost')?.options ?? [];
  return withOptions(b, 'abilityBoost', ids.map((id) => had.find((o) => o.id === id) ?? abilityOptions(id)[0]!));
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const MOST_SETS = LETTERS.length;
/** A set of equipment is only called A, B and so on. */
export const letterOf = (i: number, o: Option): string => LETTERS[i] ?? o.name;
export const lettered = (options: Option[]): Option[] => options.map((o, i) => ({ ...o, name: letterOf(i, o) }));
export const newSet = (text = ''): Option => ({ id: newInnerId(), name: '', text });

/** The text of the first set of equipment, which is the one that the guide's shop fills. */
export const packTextOf = (b: Background): string => partOf(b, 'equipment')?.options[0]?.text ?? '';

/** With this as the first set. If there was none yet, the usual 50 GP goes beside it. */
export function withPackText(b: Background, text: string): Background {
  const [first = newSet(), second, ...rest] = partOf(b, 'equipment')?.options ?? [];
  const isNew = !first.text?.trim();
  const beside = isNew && !second?.text?.trim() ? { ...(second ?? newSet()), text: '50 GP' } : second;
  return withOptions(b, 'equipment', lettered([{ ...first, text }, ...(beside ? [beside] : []), ...rest]));
}
