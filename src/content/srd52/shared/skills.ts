import type { Ability, Library, Option } from '../../../rules/types';

const skill = (id: string, name: string, ability: Ability) => ({ id, name, ability });

export const skills: Library['skills'] = [
  skill('acrobatics', 'Acrobatics', 'dex'),
  skill('animal-handling', 'Animal Handling', 'wis'),
  skill('arcana', 'Arcana', 'int'),
  skill('athletics', 'Athletics', 'str'),
  skill('deception', 'Deception', 'cha'),
  skill('history', 'History', 'int'),
  skill('insight', 'Insight', 'wis'),
  skill('intimidation', 'Intimidation', 'cha'),
  skill('investigation', 'Investigation', 'int'),
  skill('medicine', 'Medicine', 'wis'),
  skill('nature', 'Nature', 'int'),
  skill('perception', 'Perception', 'wis'),
  skill('performance', 'Performance', 'cha'),
  skill('persuasion', 'Persuasion', 'cha'),
  skill('religion', 'Religion', 'int'),
  skill('sleight-of-hand', 'Sleight of Hand', 'dex'),
  skill('stealth', 'Stealth', 'dex'),
  skill('survival', 'Survival', 'wis'),
];

/** The named skills as choice options, or all of them when none are named. */
export const skillOptions = (...ids: string[]): Option[] =>
  skills.filter((s) => !ids.length || ids.includes(s.id)).map(({ id, name }) => ({ id, name }));
