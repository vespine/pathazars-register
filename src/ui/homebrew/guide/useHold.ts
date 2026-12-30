import { useLayoutEffect, useRef } from 'preact/hooks';

const topOf = (id: string) => document.getElementById(id)!.getBoundingClientRect().top;

/**
 * The list above the cards grows and shrinks, but what he taps stays under his finger. Gives back a function
 * to call with its id, just before `changing` changes.
 */
export function useHold(changing: unknown): (id: string) => void {
  const held = useRef<{ id: string; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!held.current) return;
    const { id, top } = held.current;
    held.current = null;
    if (document.getElementById(id)) document.documentElement.scrollTop += topOf(id) - top;
  }, [changing]);
  return (id) => void (held.current = { id, top: topOf(id) });
}
