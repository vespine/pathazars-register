// How big the letters of a printed poster are, so that it is one page. As for page 1 of a character's sheet, that is
// worked out from the text before printing, because a stylesheet can't make letters smaller until they fit. The
// picture takes the room that is left, so an estimate that is a little off only makes it a little bigger or smaller.

import type { ForEveryone } from '../../monsters/page';
import { linesOf } from '../pageOne';

/** In millimetres, inside the poster's own border. */
const WIDTH = 164;
const HEIGHT = 246;
/** The shop's name above it, the terms below it, and the gaps between everything. */
const REST = 34;
const MM_PER_POINT = 25.4 / 72;
const LINE = 1.4;

/** The biggest name that takes two lines at most is the one. */
const NAMES = [60, 48, 40, 32, 26, 20, 14];
/** From the best to the least: how big the words are, and how much room there must be for the picture. */
const WORDS: [points: number, picture: number][] = [
  [20, 125], [18, 115], [16, 105], [14, 95], [13, 85], [12, 70], [11, 55], [10, 40], [9, 30],
];

/** Letters with serifs, and bold ones, can be wider than those that `linesOf` was made for. */
const WIDER = 1.12;
const heightOf = (text: string, points: number, width: number): number =>
  text === '' ? 0 : text.split('\n').reduce((sum, line) => sum + linesOf(line, width / WIDER, points), 0) * points * MM_PER_POINT * LINE;

export interface PosterFit {
  /** In points. */
  name: number;
  words: number;
  /** If not, it is too long for any letters that can be read, and goes on to the next page. */
  onePage: boolean;
}

export function posterFit({ name, look, pitch }: Omit<ForEveryone, 'kind'>): PosterFit {
  const points = NAMES.find((n) => linesOf(name, WIDTH / WIDER / 1.1, n) <= 2) ?? NAMES.at(-1)!;
  const left = HEIGHT - REST - heightOf(name, points, WIDTH / 1.1);
  const fits = WORDS.find(([n, picture]) => heightOf(look, n, WIDTH) + heightOf(pitch, n, WIDTH - 24) + picture <= left);
  return { name: points, words: fits?.[0] ?? 10, onePage: fits !== undefined };
}
