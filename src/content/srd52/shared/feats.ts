import type { Feature } from '../../../rules/types';
import { abilityOptions } from './abilities';

export const savageAttacker: Feature = {
  id: 'savage-attacker',
  name: 'Savage Attacker',
  level: 1,
  text: 'You’ve trained to deal particularly damaging strikes. Once per turn when you hit a target with a weapon, you can roll the weapon’s damage dice twice and use either roll against the target.',
};

export const alert: Feature = {
  id: 'alert',
  name: 'Alert',
  level: 1,
  text: [
    'You gain the following benefits.',
    'Initiative Proficiency. When you roll Initiative, you can add your Proficiency Bonus to the roll.',
    'Initiative Swap. Immediately after you roll Initiative, you can swap your Initiative with the Initiative of one willing ally in the same combat. You can’t make this swap if you or the ally has the Incapacitated condition.',
  ].join('\n'),
  effects: [{ kind: 'bonus', target: 'initiative', value: { proficiencyBonus: true } }],
};

/** The level 4 feature of every class. `laterLevels` is where it comes again, such as '8, 12, and 16'. */
export const improvement = (className: string, laterLevels: string): Feature => ({
  id: 'ability-score-improvement',
  name: 'Ability Score Improvement',
  level: 4,
  text: [
    `You gain the Ability Score Improvement feat (see “Feats”) or another feat of your choice for which you qualify. You gain this feature again at ${className} levels ${laterLevels}.`,
    'Increase one ability score of your choice by 2, or increase two ability scores of your choice by 1. This feat can’t increase an ability score above 20.',
  ].join('\n'),
  choices: [
    {
      id: 'ability-score-improvement',
      label: 'Ability Score Improvement',
      count: { 1: 2 },
      maxEach: 2,
      kind: 'abilityBoost',
      options: abilityOptions(),
    },
  ],
});
