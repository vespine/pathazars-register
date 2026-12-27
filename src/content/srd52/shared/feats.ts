import type { Feature } from '../../../rules/types';

type Feat = Pick<Feature, 'id' | 'name' | 'text'>;

export const savageAttacker: Feat = {
  id: 'savage-attacker',
  name: 'Savage Attacker',
  text: 'You’ve trained to deal particularly damaging strikes. Once per turn when you hit a target with a weapon, you can roll the weapon’s damage dice twice and use either roll against the target.',
};

export const abilityScoreImprovement: Feat = {
  id: 'ability-score-improvement',
  name: 'Ability Score Improvement',
  text: 'Increase one ability score of your choice by 2, or increase two ability scores of your choice by 1. This feat can’t increase an ability score above 20.',
};
