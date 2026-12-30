// Dice in the rules' own notation, such as "2d6 + 2". A plain number, such as "7", is a roll without dice.

export interface Roll {
  /** Rounded down, as the rules do. */
  average: number;
  /** '' if it is a plain number. */
  dice: string;
}

export type Die = 4 | 6 | 8 | 10 | 12 | 20;

const PLAIN = /^\d{1,4}$/;
const DICE = /^(\d{1,3})d(4|6|8|10|12|20)(?: ?([+\-−]) ?(\d{1,4}))?$/i;

export const averageOf = (count: number, die: Die, bonus: number): number => Math.floor((count * (die + 1)) / 2) + bonus;

export function rollOf(count: number, die: Die, bonus: number): Roll {
  const after = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` − ${-bonus}`;
  // No roll comes to less than nothing.
  return { average: Math.max(0, averageOf(count, die, bonus)), dice: `${count}d${die}${after}` };
}

/** What he has typed, or what is in a file. null if it isn't a roll. */
export function readRoll(text: string): Roll | null {
  const typed = text.trim();
  if (PLAIN.test(typed)) return { average: Number(typed), dice: '' };
  const [, count, die, sign, bonus] = DICE.exec(typed) ?? [];
  if (count === undefined || Number(count) === 0) return null;
  return rollOf(Number(count), Number(die) as Die, Number(bonus ?? 0) * (sign === '+' ? 1 : -1));
}
