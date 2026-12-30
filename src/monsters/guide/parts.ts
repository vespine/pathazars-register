// Things that a monster does and has, made from an idea or from his own answers.

import { isSame } from '../../homebrew/guide/ideas';
import { newInnerId } from '../../homebrew/model';
import { present, type Attack, type DamageType, type Part } from '../model';
import type { AttackIdea } from './attacks';
import type { TraitIdea } from './traits';

/** Missing: whenever it likes. */
export type Often = Part['often'];

/** What suits an area: a whole turn's damage, or half of that if it can be done every turn. */
const areaShare = (often: Often): Attack['share'] => (often ? 'usual' : 'small');

/** `damageType` in place of the idea's own. */
export function partFromAttack({ name, text, often, attack }: AttackIdea, damageType = attack?.damageType): Part {
  return {
    id: newInnerId(),
    name,
    text,
    ...(often && { often }),
    ...(attack && { attack: { ...structuredClone(attack), damageType: damageType! } }),
  };
}

export const partFromTrait = ({ name, text }: TraitIdea): Part => ({ id: newInnerId(), name, text });

/** The idea that a part came from is the one with its name, whatever else he has changed. */
export const ideaCalled = <I extends { name: string }>(ideas: I[], name: string): I | undefined =>
  ideas.find((i) => i.name === name.trim());

/** The part with this in place of how often it could be used. What an area does goes with it, unless he has set that. */
export function withOften({ often: was, ...rest }: Part, often: Often): Part {
  const part: Part = { ...rest, ...(often && { often }) };
  const { attack } = rest;
  if (attack?.kind !== 'area' || attack.share !== areaShare(was)) return part;
  return { ...part, attack: { ...attack, share: areaShare(often) } };
}

/** Whether taking it off loses nothing but the kind of hurt and how often, which are picked again with the idea. */
export function isAsMade(part: Part, made: Part): boolean {
  const { attack } = withOften(part, made.often);
  const same = { ...withOften(part, made.often), ...(attack && { attack: { ...attack, damageType: made.attack?.damageType } }) };
  return isSame(same, made);
}

/** How one of his own reaches those it hurts. */
export type Way = 'close' | 'far' | 'around';

export function attackFor(way: Way, damageType: DamageType, often: Often): Attack {
  switch (way) {
    case 'close':
      return { kind: 'melee', damageType, share: 'usual', reach: 5 };
    case 'far':
      return { kind: 'ranged', damageType, share: 'usual', reach: 60 };
    case 'around':
      return { kind: 'area', damageType, share: areaShare(often), area: { shape: 'around', feet: 10 }, save: 'dex' };
  }
}

export interface OwnAnswers {
  name: string;
  text: string;
  often: Often;
  /** Only if it hurts. */
  way?: Way;
  damageType?: DamageType;
}

export function ownPart({ name, text, often, way, damageType = 'Bludgeoning' }: OwnAnswers): Part {
  return {
    id: newInnerId(),
    name,
    text,
    ...(often && { often }),
    ...(way && { attack: attackFor(way, damageType, often) }),
  };
}

/** The same attack for others: what it lacks for that is filled in, and nothing that he has set is changed or lost. */
export function asKind({ reach, area, save, ...rest }: Attack, kind: Attack['kind']): Attack {
  const close = attackFor('close', rest.damageType, undefined).reach!;
  const far = attackFor('far', rest.damageType, undefined).reach!;
  const around = attackFor('around', rest.damageType, undefined);
  /** The usual reach for the other kind makes no sense for this one. */
  const had = (usual: number, notThis: number) => (reach === undefined || reach === notThis ? usual : reach);
  return present({
    ...rest,
    kind,
    reach: kind === 'melee' ? had(close, far) : kind === 'ranged' ? had(far, close) : reach,
    area: kind === 'area' ? (area ?? around.area) : area,
    save: kind === 'area' ? (save ?? around.save) : save,
  });
}
