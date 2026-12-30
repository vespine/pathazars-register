// The screens live in the address after the #, so the tablet's Back button moves between them.

import { useEffect, useRef, useState } from 'preact/hooks';

export type Route =
  | { screen: 'roll' | 'about' | 'homebrew' | 'monsters' }
  /** A character's sheet, the form for a homebrew item, a monster's page, or the whole form for it. */
  | { screen: 'sheet' | 'edit' | 'monster' | 'monsterForm'; id: string }
  /** Phineas's questions, where a monster is made and changed. */
  | { screen: 'changeMonster'; id: string; step: MonsterStep }
  /** The guide to making a species or a background. */
  | { screen: 'guide'; id: string; step: GuideStep };
/** The guide to a species has only 4. */
export type GuideStep = 1 | 2 | 3 | 4 | 5;

const MONSTER_STEPS = [1, 2, 3, 4, 5, 6] as const;
export type MonsterStep = (typeof MONSTER_STEPS)[number];

export const ROLL_HREF = '#/';
export const ABOUT_HREF = '#/about';

export const HOMEBREW_HREF = '#/homebrew';
export const MONSTERS_HREF = '#/monsters';
const SHEET = '#/c/';
const EDIT = '#/h/';
const GUIDE = '#/g/';
const MONSTER = '#/m/';

function hrefWith(start: string, id: string): string {
  try {
    return start + encodeURIComponent(id);
  } catch {
    return start; // an id that is not valid text; better a dead link than no roll
  }
}
export const sheetHref = (id: string): string => hrefWith(SHEET, id);
export const editHref = (id: string): string => hrefWith(EDIT, id);
export const guideHref = (id: string, step = 1): string => `${hrefWith(GUIDE, id)}/${step}`;
export const monsterHref = (id: string): string => hrefWith(MONSTER, id);
export const changeMonsterHref = (id: string, step = 1): string => `${monsterHref(id)}/edit${step === 1 ? '' : `/${step}`}`;
export const monsterFormHref = (id: string): string => `${monsterHref(id)}/form`;

function decode(encoded: string): string {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return encoded;
  }
}

function parseGuide(rest: string): Route {
  const [id = '', step] = rest.split('/');
  return { screen: 'guide', id: decode(id), step: ([1, 2, 3, 4, 5] as const).find((n) => String(n) === step) ?? 1 };
}

function parseMonster(rest: string): Route {
  const [encoded = '', then, step] = rest.split('/');
  const id = decode(encoded);
  if (then === 'edit') return { screen: 'changeMonster', id, step: MONSTER_STEPS.find((n) => String(n) === step) ?? 1 };
  return { screen: then === 'form' ? 'monsterForm' : 'monster', id };
}

function parse(hash: string): Route {
  if (hash === ABOUT_HREF) return { screen: 'about' };
  if (hash === HOMEBREW_HREF) return { screen: 'homebrew' };
  if (hash === MONSTERS_HREF) return { screen: 'monsters' };
  if (hash.startsWith(MONSTER)) return parseMonster(hash.slice(MONSTER.length));
  if (hash.startsWith(SHEET)) return { screen: 'sheet', id: decode(hash.slice(SHEET.length)) };
  if (hash.startsWith(EDIT)) return { screen: 'edit', id: decode(hash.slice(EDIT.length)) };
  if (hash.startsWith(GUIDE)) return parseGuide(hash.slice(GUIDE.length));
  return { screen: 'roll' };
}

/** The same for two addresses that show the same screen. */
const screenKey = (hash: string): string => {
  const route = parse(hash);
  if ('step' in route) return `${route.screen} ${route.step} ${route.id}`;
  return 'id' in route ? `${route.screen} ${route.id}` : route.screen;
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
