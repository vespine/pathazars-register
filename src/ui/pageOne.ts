// What fits on page 1 of the paper copy. It is worked out from the text before printing, because a
// stylesheet can't move what is too long to another page. Heights and widths are in millimetres, and
// err on the large side: a browser's own font may be wider than the one this was tried with.

import type { TrackerNow } from '../rules/derive';
import { restNotes } from './format';

const LINE = 4.8;
const MM_PER_POINT = 25.4 / 72;
/** The right-hand column, which has everything that can vary in length. */
const COLUMN = 117;
/** A heading, and the gap above it, which the first one doesn't have. */
const HEADING = 8.6;
const SECTION_GAP = 2;
/** The line that says there is more on the next page. */
const POINTER = 5.2;
/**
 * The height of the column when each name at the top of the page takes one line. Of the 273 on a page,
 * 89 are above the column and 41 below it, or 94 and 44 with a wide font, which wraps labels there. 5
 * are for one line of armour worn, and `lostToWorn` counts any more. As heights here err on the large
 * side, at least 12 are then kept spare, even with a wide font.
 */
const ROOM = 119.2;

/** Roughly how wide a character is, for a font size of 1. */
function widthOf(char: string): number {
  if (/[ ilj.,;:'’|!()[\]]/.test(char)) return 0.34;
  if (/[WMmw@%]/.test(char)) return 1;
  if (/[a-z0-9]/.test(char)) return 0.58;
  return /[\u0020-\u024f−–—]/.test(char) ? 0.76 : 1.1;
}

/** The width of some text on one line. */
export const textWidth = (text: string, points = 10): number =>
  [...text].reduce((sum, char) => sum + widthOf(char), 0) * points * MM_PER_POINT;

/** How many lines some text takes, with its words kept whole where they fit. */
export function linesOf(text: string, width = COLUMN, points = 10): number {
  const space = textWidth(' ', points);
  let lines = 1;
  let used = 0;
  for (const word of text.split(/\s+/)) {
    const needed = textWidth(word, points);
    if (used > 0 && used + space + needed > width) {
      lines++;
      used = 0;
    }
    used += (used > 0 ? space : 0) + needed;
    if (used > width) {
      const more = Math.ceil(used / width) - 1;
      lines += more;
      used -= more * width;
    }
  }
  return lines;
}

export const textHeight = (text: string): number => linesOf(text) * LINE + 0.4;

const BOX = 5.5;
const BOX_GAP = 2;
const COUNT_LINE = 28;
const PART_GAP = 3;
const SMALL = 9;

/** A name, its boxes or a line to write on, and the notes, which go below each other if they must. */
export function trackerHeight(t: TrackerNow, boxes: number | null): number {
  const notes = restNotes(t);
  const parts = [
    { width: textWidth(t.name) * 1.1, height: linesOf(t.name) * LINE },
    boxes === null
      ? { width: COUNT_LINE, height: LINE }
      : { width: boxes * (BOX + BOX_GAP) - BOX_GAP, height: BOX },
    { width: textWidth(notes, SMALL), height: linesOf(notes, COLUMN, SMALL) * LINE },
  ];
  const rows: number[] = [];
  let used = Infinity;
  for (const { width, height } of parts) {
    if (used + PART_GAP + width > COLUMN) {
      rows.push(height);
      used = width;
    } else {
      rows.push(Math.max(rows.pop()!, height));
      used += PART_GAP + width;
    }
  }
  return 1.6 + rows.reduce((a, b) => a + b) + rows.length - 1;
}

/** Longer names than this at the top of the page are printed in smaller letters. */
export const LONG_NAME = 30;

/** What long names at the top of the page take from the column. */
export function lostToNames(name: string, others: string[]): number {
  const isLong = (text: string) => text.length > LONG_NAME;
  const nameHeight = isLong(name) ? linesOf(name, 184, 12) * 5.1 : linesOf(name, 184, 24) * 10.2;
  const otherHeights = others.map((other) => (isLong(other) ? linesOf(other, 48, 8) * 3.9 : linesOf(other, 48, 14) * 6.3));
  return Math.max(0, nameHeight - 11.4) + Math.max(0, ...otherHeights.map((height) => height - 6.5));
}

/** What the armour worn takes from the column when it needs more than its one line. */
export const lostToWorn = (worn: string): number => (linesOf(`Armour worn ${worn}`) - 1) * LINE;

export interface Turn {
  section: number;
  upTo: number;
}

/**
 * How many items of each section fit. Sections and their items get room in the order given, so what can
 * best wait for the next page comes last. The rest of a section goes there, with a line here to say so.
 * A section with no items has no heading, except for the `emptyHeadings` that are printed all the same.
 * With `turns`, each in order gives a section room up to its `upTo`th item, so that the rest of it can
 * wait for a later section.
 */
export function fitOnPageOne(
  sections: number[][],
  lost: number,
  emptyHeadings = 0,
  turns: Turn[] = sections.map((items, section) => ({ section, upTo: items.length })),
): number[] {
  const sum = (items: number[]) => items.reduce((a, b) => a + b, 0);
  const headings = (sections.filter((items) => items.length > 0).length + emptyHeadings) * HEADING - SECTION_GAP;
  let left = ROOM - lost - headings;
  if (sum(sections.map(sum)) <= left) return sections.map((items) => items.length);
  // Room for a line in every section, which one that fits whole gives back.
  left -= sections.filter((items) => items.length > 0).length * POINTER;
  const fitted = sections.map(() => 0);
  const full = new Set<number>();
  for (const { section, upTo } of turns) {
    const items = sections[section]!;
    let next = fitted[section]!;
    if (full.has(section) || next === items.length) continue;
    const rest = sum(items.slice(next));
    if (upTo >= items.length && rest <= left + POINTER) {
      left += POINTER - rest;
      next = items.length;
    } else {
      while (next < upTo && items[next]! <= left) left -= items[next++]!;
      if (next < upTo) full.add(section);
    }
    fitted[section] = next;
  }
  return fitted;
}
