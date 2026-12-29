// What the species that hand down spells share.

import type { Ability, Choice, Effect, Option } from '../../../rules/types';
import { abilityOptions } from './abilities';

/**
 * A row of a table such as Elven Lineages: what it gives at levels 1, 3 and 5, and the ids of its spells.
 * The two higher spells can each be cast once a day without a slot.
 */
export const lineage = (
  id: string, name: string, first: string, third: string, fifth: string,
  [cantrip, atThree, atFive]: [string, string, string], effects: Effect[] = [],
): Option => ({
  id,
  name,
  text: [`Level 1: ${first}`, `Level 3: ${third}`, `Level 5: ${fifth}`].join('\n'),
  effects: [
    ...effects,
    { kind: 'spells', spells: { 1: [cantrip] } },
    {
      kind: 'spells',
      spells: { 3: [atThree], 5: [atFive] },
      free: { uses: 1, shortRest: 0, longRest: 'all' },
    },
  ],
});

/** The choice of the ability that the spells of `name` use. */
export const spellAbilityChoice = (name: string, ...abilities: Ability[]): Choice => ({
  id: 'spellcasting-ability',
  label: `${name} spellcasting ability`,
  count: { 1: 1 },
  kind: 'plain',
  options: abilityOptions(...abilities).map((o) => ({ ...o, effects: [{ kind: 'spellAbility', ability: o.id }] })),
});

/** The choice of a species that can be of either size. The species' own is left blank until it is made. */
export const sizeChoice = (medium: string, small: string): Choice => {
  const size = (id: string, name: string, text: string): Option => ({ id, name, text, effects: [{ kind: 'size', size: name }] });
  return {
    id: 'size', label: 'Size', count: { 1: 1 }, kind: 'plain',
    options: [size('medium', 'Medium', medium), size('small', 'Small', small)],
  };
};
