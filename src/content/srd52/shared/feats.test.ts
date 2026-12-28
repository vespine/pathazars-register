import { expect, test } from 'vitest';
import { alert, improvement, laterImprovement, savageAttacker } from './feats';

test('the level 4 improvement names its class and later levels', () => {
  const f = improvement('Rogue', '8, 10, 12, and 16');
  expect(f).toMatchObject({ id: 'ability-score-improvement', name: 'Ability Score Improvement', level: 4 });
  expect(f.text.split('\n')).toEqual([
    'You gain the Ability Score Improvement feat (see “Feats”) or another feat of your choice for which you qualify. You gain this feature again at Rogue levels 8, 10, 12, and 16.',
    'Increase one ability score of your choice by 2, or increase two ability scores of your choice by 1. This feat can’t increase an ability score above 20.',
  ]);
  expect(f.choices).toEqual([
    {
      id: 'ability-score-improvement', label: 'Ability Score Improvement', count: { 1: 2 }, maxEach: 2,
      kind: 'abilityBoost',
      options: [
        { id: 'str', name: 'Strength' }, { id: 'dex', name: 'Dexterity' }, { id: 'con', name: 'Constitution' },
        { id: 'int', name: 'Intelligence' }, { id: 'wis', name: 'Wisdom' }, { id: 'cha', name: 'Charisma' },
      ],
    },
  ]);
});

test('each later improvement has ids and a name of its own', () => {
  const [first] = improvement('Rogue', '8').choices!;
  const f = laterImprovement(8);
  expect(f).toMatchObject({ id: 'ability-score-improvement-8', name: 'Ability Score Improvement (level 8)', level: 8 });
  expect(f.text).toBe(
    'Increase one ability score of your choice by 2, or increase two ability scores of your choice by 1. This feat can’t increase an ability score above 20.',
  );
  expect(f.choices).toEqual([
    { ...first, id: 'ability-score-improvement-8', label: 'Ability Score Improvement (level 8)' },
  ]);
});

test('Savage Attacker is a level 1 feature', () => {
  expect(savageAttacker).toMatchObject({ id: 'savage-attacker', name: 'Savage Attacker', level: 1 });
});

test('Alert adds the Proficiency Bonus to Initiative', () => {
  expect(alert).toMatchObject({ id: 'alert', name: 'Alert', level: 1 });
  expect(alert.effects).toEqual([{ kind: 'bonus', target: 'initiative', value: { proficiencyBonus: true } }]);
  expect(alert.text.split('\n')).toEqual([
    'You gain the following benefits.',
    'Initiative Proficiency. When you roll Initiative, you can add your Proficiency Bonus to the roll.',
    'Initiative Swap. Immediately after you roll Initiative, you can swap your Initiative with the Initiative of one willing ally in the same combat. You can’t make this swap if you or the ally has the Incapacitated condition.',
  ]);
});
