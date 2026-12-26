// The screens live in the address after the #, so the tablet's Back button moves between them.

import { useEffect, useState } from 'preact/hooks';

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

export function useRoute(): Route {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const read = () => {
      setHash(location.hash);
      document.documentElement.scrollTop = 0;
    };
    window.addEventListener('hashchange', read);
    // It may have changed between the first render and now.
    setHash(location.hash);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  return parse(hash);
}
