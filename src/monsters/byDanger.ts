// What the monsters of the free rules have at each danger, and what each type of creature is like. Both tables
// are made by scripts/monster-table.py out of the 330 monsters in SRD 5.2.1, and it says how. Proficiency
// Bonus and XP are the rules' own.

import { DANGERS, type CreatureType, type Danger } from './model';

/** The lowest, the middle and the highest. The middle never falls as the danger rises. */
export type Range = readonly [lowest: number, middle: number, highest: number];

export interface AtDanger {
  armorClass: Range;
  hitPoints: Range;
  toHit: Range;
  dc: Range;
  /** Of one usual hit, on average. */
  damage: Range;
  /** On its turn. */
  attacks: Range;
}

type Row = [armorClass: Range, hitPoints: Range, toHit: Range, dc: Range, damage: Range, attacks: Range];

/**
 * After each is how many monsters there are. Where the middle values fell from one danger to the next, those dangers
 * share their mean, so that more danger never means weaker. A danger with no monsters lies by even steps between
 * those that have some.
 */
const TABLE: Record<Danger, Row> = {
  '0': [[5, 12, 13], [1, 3, 13], [1, 2, 5], [10, 10, 12], [1, 1, 4], [1, 1, 1]], // 29
  '1/8': [[10, 12, 16], [5, 9, 17], [2, 4, 5], [10, 10, 12], [4, 4, 7], [1, 1, 1]], // 19
  '1/4': [[5, 12, 17], [9, 13, 22], [2, 4, 6], [10, 10, 12], [4, 6, 10], [1, 1, 2]], // 32
  '1/2': [[9, 12, 18], [11, 21, 33], [3, 4, 6], [10, 11, 12], [3, 6, 12], [1, 1, 2]], // 27
  '1': [[10, 13, 18], [21, 26, 45], [3, 5, 6], [10, 11, 14], [4, 8, 14], [1, 1, 2]], // 27
  '2': [[6, 13, 19], [27, 45, 85], [2, 5, 7], [10, 12, 14], [6, 11, 18], [1, 1, 2]], // 42
  '3': [[11, 15, 18], [45, 65, 90], [4, 5, 7], [11, 12, 13], [7, 12, 23], [1, 2, 3]], // 25
  '4': [[7, 15, 19], [45, 76, 120], [5, 6, 8], [12, 13, 16], [9, 14, 19], [1, 2, 2]], // 16
  '5': [[9, 15, 20], [67, 104, 147], [6, 7, 9], [13, 14, 16], [8, 14, 22], [1, 2, 4]], // 25
  '6': [[13, 15, 19], [81, 123, 152], [6, 7, 10], [13, 14, 18], [9, 15, 24], [2, 3, 3]], // 11
  '7': [[12, 16, 18], [119, 126, 168], [7, 7, 9], [13, 14, 17], [12, 17, 22], [2, 3, 3]], // 6
  '8': [[13, 16, 18], [85, 136, 184], [6, 7, 10], [13, 14, 16], [9, 17, 29], [2, 3, 5]], // 10
  '9': [[14, 16, 18], [123, 161, 200], [8, 9, 12], [15, 16, 17], [15, 17, 31], [2, 3, 3]], // 8
  '10': [[17, 17, 18], [136, 178, 229], [8, 9, 10], [16, 16, 17], [12, 20, 39], [2, 3, 3]], // 6
  '11': [[15, 17, 18], [168, 193, 248], [8, 9, 13], [16, 16, 19], [14, 23, 32], [1, 3, 3]], // 7
  '12': [[17, 17, 18], [170, 193, 193], [8, 9, 9], [16, 16, 17], [23, 23, 27], [3, 3, 4]], // 2
  '13': [[16, 17, 18], [172, 196, 230], [9, 10, 14], [15, 18, 19], [15, 23, 36], [2, 3, 3]], // 6
  '14': [[18, 18, 19], [184, 196, 228], [10, 11, 11], [17, 18, 18], [17, 23, 24], [3, 3, 3]], // 3
  '15': [[17, 18, 19], [187, 209, 247], [9, 11, 14], [17, 18, 19], [21, 23, 36], [1, 3, 3]], // 4
  '16': [[16, 19, 20], [212, 220, 262], [10, 12, 13], [17, 19, 20], [17, 23, 36], [2, 3, 6]], // 5
  '17': [[17, 19, 20], [199, 249, 356], [12, 13, 14], [19, 20, 21], [18, 23, 30], [2, 3, 3]], // 4
  '18': [[18, 19, 19], [243, 268, 321], [13, 13, 14], [19, 20, 20], [25, 25, 34], [2, 3, 3]], // 0
  '19': [[19, 19, 19], [287, 287, 287], [14, 14, 14], [20, 20, 20], [28, 28, 39], [2, 3, 3]], // 1
  '20': [[20, 20, 21], [332, 333, 337], [14, 14, 14], [21, 21, 22], [24, 28, 28], [3, 3, 4]], // 3
  '21': [[20, 21, 22], [297, 341, 367], [12, 15, 15], [20, 22, 25], [26, 28, 58], [2, 3, 3]], // 4
  '22': [[21, 21, 22], [402, 423, 444], [15, 15, 16], [22, 22, 23], [27, 28, 28], [3, 3, 3]], // 2
  '23': [[18, 22, 22], [468, 481, 481], [16, 17, 17], [23, 24, 25], [24, 28, 29], [2, 3, 3]], // 3
  '24': [[22, 22, 22], [507, 526, 546], [17, 17, 17], [24, 24, 24], [28, 28, 29], [3, 3, 3]], // 2
  '25': [[22, 22, 22], [538, 554, 571], [17, 17, 17], [24, 24, 24], [28, 28, 29], [3, 3, 3]], // 0
  '26': [[23, 23, 23], [570, 583, 596], [17, 17, 17], [25, 25, 25], [28, 29, 29], [3, 3, 3]], // 0
  '27': [[23, 23, 23], [602, 611, 621], [18, 18, 18], [25, 25, 25], [29, 29, 29], [3, 4, 4]], // 0
  '28': [[24, 24, 24], [633, 640, 646], [18, 18, 18], [26, 26, 26], [29, 29, 29], [3, 4, 4]], // 0
  '29': [[24, 24, 24], [665, 668, 671], [18, 18, 18], [26, 26, 26], [29, 29, 29], [3, 4, 4]], // 0
  '30': [[25, 25, 25], [697, 697, 697], [19, 19, 19], [27, 27, 27], [30, 30, 30], [4, 4, 4]], // 1
};

export function atDanger(danger: Danger): AtDanger {
  const [armorClass, hitPoints, toHit, dc, damage, attacks] = TABLE[danger];
  return { armorClass, hitPoints, toHit, dc, damage, attacks };
}

/** The middle Strength, Dexterity, Constitution, Intelligence, Wisdom and Charisma. After each is how many there are. */
export const TYPE_SCORES: Record<CreatureType, [str: number, dex: number, con: number, int: number, wis: number, cha: number]> = {
  Aberration: [16, 11, 15, 6, 13, 6], // 9
  Beast: [14, 13, 12, 2, 11, 5], // 90
  Celestial: [18, 17, 16, 16, 18, 18], // 13
  Construct: [18, 10, 18, 3, 10, 1], // 10
  Dragon: [23, 10, 21, 14, 13, 17], // 45
  Elemental: [15, 13, 15, 9, 11, 10], // 17
  Fey: [13, 14, 12, 10, 11, 11], // 15
  Fiend: [18, 15, 16, 13, 13, 15], // 29
  Giant: [22, 9, 20, 8, 10, 8], // 10
  Humanoid: [12, 13, 12, 10, 11, 11], // 26
  Monstrosity: [17, 13, 15, 5, 12, 8], // 37
  Ooze: [14, 5, 16, 1, 6, 1], // 4
  Plant: [10, 7, 13, 7, 10, 5], // 6
  Undead: [14, 14, 15, 10, 10, 11], // 19
};

/** In the order of DANGERS. */
const XP = [
  10, 25, 50, 100, 200, 450, 700, 1_100, 1_800, 2_300, 2_900, 3_900, 5_000, 5_900, 7_200, 8_400, 10_000, 11_500, 13_000, 15_000,
  18_000, 20_000, 22_000, 25_000, 33_000, 41_000, 50_000, 62_000, 75_000, 90_000, 105_000, 120_000, 135_000, 155_000,
];

/** For danger 0 it is this or nothing: see numbers.ts. */
export const xpAt = (danger: Danger): number => XP[DANGERS.indexOf(danger)]!;

/** +2 up to 4, and one more for each four after that. */
export function proficiencyBonusAt(danger: Danger): number {
  const rating = danger.includes('/') ? 0 : Number(danger);
  return 2 + Math.floor(Math.max(0, rating - 1) / 4);
}

/** How Phineas puts it. Each goes on until the next. */
const WORDS: [from: Danger, words: string][] = [
  ['0', 'Harmless, probably'],
  ['1/8', 'A nuisance'],
  ['1', 'Trouble for beginners'],
  ['3', 'Trouble for anybody'],
  ['5', 'Bring everyone you know'],
  ['11', 'They will write songs about it'],
  ['17', 'Run'],
];

export interface DangerWords {
  words: string;
  dangers: Danger[];
}

export const DANGER_WORDS: DangerWords[] = WORDS.map(([from, words], i) => {
  const next = WORDS[i + 1];
  return { words, dangers: DANGERS.slice(DANGERS.indexOf(from), next && DANGERS.indexOf(next[0])) };
});

export const dangerWords = (danger: Danger): string => DANGER_WORDS.find((w) => w.dangers.includes(danger))!.words;
