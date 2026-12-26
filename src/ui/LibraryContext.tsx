// The library that every screen reads: the built-in content with his homebrew.

import { createContext, type ComponentChildren } from 'preact';
import { useContext, useLayoutEffect, useMemo, useState } from 'preact/hooks';
import { buildLibrary, builtIn } from '../content';
import type { Library } from '../rules/types';
import { heldHomebrew, onHomebrew, type HeldHomebrew } from './heldHomebrew';

export const LibraryContext = createContext<Library>(builtIn);

export const useLibrary = (): Library => useContext(LibraryContext);

function useHeldHomebrew(): HeldHomebrew {
  const [held, setHeld] = useState(heldHomebrew);
  // A layout effect, so that there is no gap in which a change goes unnoticed.
  useLayoutEffect(() => onHomebrew(() => setHeld(heldHomebrew())), []);
  return held;
}

/** Reads nothing itself. Each screen calls `loadLatest` as it opens and on return, which updates this. */
export function LibraryProvider(p: { children: ComponentChildren }) {
  const { items } = useHeldHomebrew();
  const library = useMemo(() => buildLibrary(items), [items]);
  return <LibraryContext.Provider value={library}>{p.children}</LibraryContext.Provider>;
}

/** Explains the holes in characters that use homebrew. */
export function HomebrewNotice() {
  return useHeldHomebrew().unopened ? (
    <p class="notice">
      Your homebrew couldn't be opened. Nothing has been deleted. Characters that use it will have holes
      until it can be.
    </p>
  ) : null;
}
