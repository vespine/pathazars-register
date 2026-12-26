import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { takeArrival } from './useRoute';

/** A screen's heading. It takes the focus when he arrives from another screen, not on opening the app. */
export function ScreenHeading(p: { id?: string; class?: string; children: ComponentChildren }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (takeArrival()) ref.current!.focus({ preventScroll: true });
  }, []);
  return (
    <h2 ref={ref} id={p.id} class={p.class} tabIndex={-1}>
      {p.children}
    </h2>
  );
}
