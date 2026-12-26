// The screens live in the address after the #, so the tablet's Back button moves between them.

import { useEffect, useRef, useState } from 'preact/hooks';

export type Route = { screen: 'roll' } | { screen: 'about' } | { screen: 'sheet'; id: string };

export const ROLL_HREF = '#/';
export const ABOUT_HREF = '#/about';

export function sheetHref(id: string): string {
  try {
    return `#/c/${encodeURIComponent(id)}`;
  } catch {
    return '#/c/'; // an id that is not valid text; better a dead link than no roll
  }
}

function parse(hash: string): Route {
  if (hash === ABOUT_HREF) return { screen: 'about' };
  if (!hash.startsWith('#/c/')) return { screen: 'roll' };
  const encoded = hash.slice('#/c/'.length);
  try {
    return { screen: 'sheet', id: decodeURIComponent(encoded) };
  } catch {
    return { screen: 'sheet', id: encoded };
  }
}

/** The same for two addresses that show the same screen. */
const screenKey = (hash: string): string => {
  const route = parse(hash);
  return route.screen === 'sheet' ? `sheet ${route.id}` : route.screen;
};

/** Set by a change of screen, and cleared by the new screen's heading. */
let arriving = false;

/** Whether the focus should move to a heading that has just appeared. True once for each new screen. */
export function takeArrival(): boolean {
  const was = arriving;
  arriving = false;
  return was;
}

export function useRoute(): Route {
  const [hash, setHash] = useState(location.hash);
  const shown = useRef(hash);
  useEffect(() => {
    const read = () => {
      if (screenKey(shown.current) !== screenKey(location.hash)) arriving = true;
      shown.current = location.hash;
      setHash(location.hash);
      document.documentElement.scrollTop = 0;
    };
    window.addEventListener('hashchange', read);
    // It may have changed between the first render and now.
    if (shown.current !== location.hash) read();
    return () => {
      window.removeEventListener('hashchange', read);
      arriving = false;
    };
  }, []);
  return parse(hash);
}
