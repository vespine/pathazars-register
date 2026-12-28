import type { Ability, Option } from '../../../rules/types';

const all: (Option & { id: Ability })[] = [
  { id: 'str', name: 'Strength' },
  { id: 'dex', name: 'Dexterity' },
  { id: 'con', name: 'Constitution' },
  { id: 'int', name: 'Intelligence' },
  { id: 'wis', name: 'Wisdom' },
  { id: 'cha', name: 'Charisma' },
];

/** The named abilities as choice options, or all six when none are named. */
export const abilityOptions = (...ids: Ability[]): (Option & { id: Ability })[] =>
  all.filter((a) => !ids.length || ids.includes(a.id)).map((a) => ({ ...a }));
