// Small parts that the pages of the paper copy share.

import type { ComponentChildren } from 'preact';
import type { ActiveChoice } from '../rules/derive';

/** A line to write on, where something is still missing. */
export const Blank = () => <span class="blank" />;

/** Empty boxes to tick with a pencil. */
export const TickBoxes = ({ count }: { count: number }) => (
  <span class="tick-boxes">
    {Array.from({ length: count }, (_, i) => (
      <span class="tick-box" key={i} />
    ))}
  </span>
);

/** A line to write a number on, with what it is out of. */
export const WriteCount = ({ of }: { of?: ComponentChildren }) => (
  <span class="print-count">
    <Blank />
    {of !== undefined && <> of {of}</>}
  </span>
);

export function Stat(p: { label: string; value: string | number | null; children?: ComponentChildren }) {
  return (
    <div class="print-box">
      <h2>{p.label}</h2>
      <p class="print-big">{p.value ?? <Blank />}</p>
      {p.children}
    </div>
  );
}

/** The most lines to write on for one choice. */
export const MOST_BLANKS = 4;

/** A choice still to be made, with lines to write the rest on. */
export function Unmade({ choice: { count, chosen }, text }: { choice: ActiveChoice; text: string }) {
  return (
    <p class="print-unmade">
      <span>{text}</span>
      {Array.from({ length: Math.min(count - chosen.length, MOST_BLANKS) }, (_, i) => (
        <Blank key={i} />
      ))}
    </p>
  );
}
