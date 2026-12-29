// Makes a double tap one tap, everywhere in the guide. The first half often moves the page, closes a box or
// opens the next step, so the second would land on something he never saw.

import { useLayoutEffect } from 'preact/hooks';

/** Slower than this, two taps are meant. */
const DOUBLE_TAP_MS = 300;
/** Further apart than this, they are too. */
const SAME_PLACE_PX = 40;

let guideOpen = false;
let last: { target: EventTarget | null; at: number; x: number; y: number; inGuide: boolean } | null = null;

/** What the browser itself does with a tap on a label: it clicks what the label is for. */
const isFromLabel = (e: MouseEvent): boolean =>
  last?.target !== e.target && last?.target instanceof Element && last.target.closest('label')?.control === e.target;

function isSecondHalf(e: MouseEvent): boolean {
  // Keyboard presses have a detail of 0.
  if (!last || e.detail === 0 || !(guideOpen || last.inGuide)) return false;
  if (e.timeStamp - last.at >= DOUBLE_TAP_MS || isFromLabel(e)) return false;
  // It has a detail of 1 if the browser no longer counts the two as one, as what is there has changed.
  return e.detail > 1 || Math.hypot(e.clientX - last.x, e.clientY - last.y) < SAME_PLACE_PX;
}

// Before anything on the page hears of it. A tap that opens the guide, or leaves it, has a second half too.
document.addEventListener(
  'click',
  (e) => {
    const second = isSecondHalf(e);
    if (e.detail > 0 && !isFromLabel(e)) {
      last = { target: e.target, at: e.timeStamp, x: e.clientX, y: e.clientY, inGuide: guideOpen };
    }
    if (!second) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  true,
);
// This is what moves the focus, and a text box would bring up the keyboard. A double tap that began in the same
// box picks out a word.
document.addEventListener(
  'mousedown',
  (e) => {
    if (e.target !== last?.target && isSecondHalf(e)) e.preventDefault();
  },
  true,
);

/** For as long as the guide is on screen. */
export function useOneTap(): void {
  useLayoutEffect(() => {
    guideOpen = true;
    return () => void (guideOpen = false);
  }, []);
}
