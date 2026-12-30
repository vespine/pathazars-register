// "My own idea" for a monster: a few short questions, one at a time, that make something it does or has.

import { LONGEST_TEXT } from '../../homebrew/model';
import type { DamageType, Part } from '../model';
import { ownPart, type Way } from './parts';

export type OwnKind = 'action' | 'trait';
export type OwnDoes = 'hurt' | 'stop' | 'move' | 'other';
export type OwnQuestion = 'does' | 'words' | 'way' | 'hurt' | 'often';

/** His answers so far. */
export interface OwnPartDraft {
  /** How many he has gone past. */
  at: number;
  does?: OwnDoes;
  name: string;
  text: string;
  way: Way;
  damageType: DamageType;
  /** Missing while he keeps to the one that suits it. */
  often?: 'always' | 'recharge' | 'once';
}

export const NEW_OWN_PART: OwnPartDraft = { at: 0, name: '', text: '', way: 'close', damageType: 'Bludgeoning' };

/** Those that he is asked, which depends on what it is for. */
export function questionsFor(kind: OwnKind, { does }: OwnPartDraft): OwnQuestion[] {
  if (kind === 'trait') return ['words', 'often'];
  return does === 'hurt' ? ['does', 'words', 'way', 'hurt', 'often'] : ['does', 'words', 'often'];
}

/** The answer to "how often" that suits it. */
export const goodOften = (kind: OwnKind, { does, way }: OwnPartDraft): 'always' | 'recharge' =>
  kind === 'action' && does === 'hurt' && way === 'around' ? 'recharge' : 'always';

export function partFromDraft(kind: OwnKind, draft: OwnPartDraft): Part {
  const { does, name, text, way, damageType, often = goodOften(kind, draft) } = draft;
  const hurts = kind === 'action' && does === 'hurt';
  return ownPart({ name, text, often: often === 'always' ? undefined : often, ...(hurts && { way, damageType }) });
}

/** Ways to begin what it does, for him to finish. The page puts in the number after "DC". */
const BEGINNINGS: Record<OwnDoes | 'trait', string[]> = {
  hurt: ['If it hits, the target '],
  stop: [
    'Wisdom Saving Throw: DC, one creature that can see it. Failure: The target ',
    'Dexterity Saving Throw: DC, one creature within 5 feet of it. Failure: The target ',
  ],
  move: ['It jumps ', 'It takes the Hide action, and then it '],
  other: ['It ', 'Everyone who can see it '],
  trait: ['It can ', 'It can’t ', 'It always ', 'Anyone who touches it '],
};
// The longest first, as one may be how another begins.
const ALL_BEGINNINGS = [...new Set(Object.values(BEGINNINGS).flat())].sort((a, b) => b.length - a.length);

export const beginningsFor = (kind: OwnKind, { does = 'other' }: OwnPartDraft): string[] =>
  BEGINNINGS[kind === 'trait' ? 'trait' : does];

/** What he wrote, with this in front, or in place of the beginning it has. All that he added to that stays. */
export function beginWith(text: string, beginning: string): string {
  const had = ALL_BEGINNINGS.find((b) => text.startsWith(b)) ?? '';
  return (beginning + text.slice(had.length)).slice(0, LONGEST_TEXT);
}
