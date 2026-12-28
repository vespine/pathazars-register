// The parts that most classes have, ready to put in a class he is making.

import { laterImprovement } from '../content/srd52/shared/feats';
import type { Choice, Feature } from '../rules/types';
import { LONGEST_NAME, newInnerId } from './model';

const choicesIn = (features: Feature[]): Choice[] => features.flatMap((f) => f.choices ?? []);
const hasKind = (f: Feature, kind: Choice['kind']): boolean => choicesIn([f]).some((c) => c.kind === kind);

export const hasSubclassChoice = (features: Feature[]): boolean => features.some((f) => hasKind(f, 'subclass'));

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

/** The usual levels, and after them the last one, wherever he then moves it. */
const IMPROVEMENT_LEVELS = [4, 8, 12, 16, 19];

/** At the first usual level without one. */
export function improvementFeature(features: Feature[]): Feature {
  const had = features.filter((f) => hasKind(f, 'abilityBoost')).map((f) => f.level);
  const level = IMPROVEMENT_LEVELS.find((l) => !had.includes(l)) ?? IMPROVEMENT_LEVELS.at(-1)!;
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

/** At another level. A level in its name, as an included class's improvements have, follows it. */
export function atLevel(f: Feature, level: number): Feature {
  const ending = ` (level ${f.level})`;
  const name = f.name.endsWith(ending) ? `${f.name.slice(0, -ending.length)} (level ${level})` : f.name;
  return { ...f, name: name.slice(0, LONGEST_NAME), level };
}
