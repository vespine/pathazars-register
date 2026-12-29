// The parts that most classes have, ready to put in a class he is making.

import { laterImprovement } from '../content/srd52/shared/feats';
import type { Choice, Feature, Option } from '../rules/types';
import { LONGEST_NAME, newInnerId } from './model';

const choicesIn = (features: Feature[]): Choice[] => features.flatMap((f) => f.choices ?? []);
const hasKind = (f: Feature, kind: Choice['kind']): boolean => choicesIn([f]).some((c) => c.kind === kind);

/** The level a subclass is picked at. undefined without a subclass choice. */
export function subclassLevel(features: Feature[]): number | undefined {
  const levels = features.filter((f) => hasKind(f, 'subclass')).map((f) => f.level);
  return levels.length > 0 ? Math.min(...levels) : undefined;
}

/**
 * `otherChoices` are those that come with the class itself. The choice has the id the included classes
 * use, if it is free: one taken out by mistake can then be put back without characters losing their pick.
 */
export function subclassFeature(features: Feature[], otherChoices: Choice[]): Feature {
  const taken = [...otherChoices, ...choicesIn(features)].some((c) => c.id === 'subclass');
  return {
    id: newInnerId(),
    name: 'Subclass',
    level: 3,
    text: 'You choose a subclass. It gives you features of its own as you go up levels.',
    choices: [{ id: taken ? newInnerId() : 'subclass', label: '', count: { 1: 1 }, kind: 'subclass', options: [] }],
  };
}

const IMPROVEMENT_LEVELS = [4, 8, 12, 16, 19];

/** Itself, or in one of its options, as in an Epic Boon. */
const raisesScores = (c: Choice): boolean =>
  c.kind === 'abilityBoost' || c.options.some((o) => o.choices?.some(raisesScores));

/** The first usual level where nothing raises ability scores. undefined if there is none. */
export function improvementLevel(features: Feature[]): number | undefined {
  const had = features.filter((f) => f.choices?.some(raisesScores)).map((f) => f.level);
  return IMPROVEMENT_LEVELS.find((l) => !had.includes(l));
}

export function improvementFeature(level: number): Feature {
  const usual = laterImprovement(level);
  // A blank label follows the feature's name.
  return { ...usual, id: newInnerId(), choices: usual.choices!.map((c) => ({ ...c, id: newInnerId(), label: '' })) };
}

export const extraAttackFeature = (): Feature => ({
  id: newInnerId(),
  name: 'Extra Attack',
  level: 5,
  text: 'You can attack twice instead of once whenever you take the Attack action on your turn.',
});

/** Whether the form could make this option again, were it taken out. */
export const canAddOptionBack = (o: Option): boolean =>
  !o.effects && !o.choices && o.level === undefined && o.needs === undefined && o.repeat === undefined;

/** The same for a choice. With `levels`, the usual parts are there to add too. */
export function canAddBack(c: Choice, levels: boolean): boolean {
  if (c.distinct !== undefined || c.optional || c.note !== undefined) return false;
  if (c.kind === 'plain') return c.options.every(canAddOptionBack);
  if (!levels) return false;
  if (c.kind === 'subclass') return true;
  const [usual] = improvementFeature(IMPROVEMENT_LEVELS[0]!).choices!;
  return c.kind === 'abilityBoost' && c.max === usual!.max && c.maxEach === usual!.maxEach && c.options.length === usual!.options.length;
}

/** At another level. A level in its name, as an included class's improvements have, follows it. */
export function atLevel(f: Feature, level: number): Feature {
  const ending = ` (level ${f.level})`;
  const name = f.name.endsWith(ending) ? `${f.name.slice(0, -ending.length)} (level ${level})` : f.name;
  return { ...f, name: name.slice(0, LONGEST_NAME), level };
}
