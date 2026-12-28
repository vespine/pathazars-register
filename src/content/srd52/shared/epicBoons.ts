import type { Ability, Feature, Option } from '../../../rules/types';
import { abilityOptions } from './abilities';

/** A boon that raises one of the named abilities by 1, or any of them when none are named. */
const boon = (id: string, name: string, benefits: string[], ...abilities: Ability[]): Option => ({
  id,
  name,
  text: ['You gain the following benefits.', ...benefits].join('\n'),
  choices: [
    {
      id: 'ability-score',
      label: `${name} ability score`,
      count: { 1: 1 },
      max: 30,
      kind: 'abilityBoost',
      options: abilityOptions(...abilities),
    },
  ],
});

const ANY_ABILITY = 'Ability Score Increase. Increase one ability score of your choice by 1, to a maximum of 30.';

const SPELL_RECALL = 'spell-recall';

/** The Epic Boon feats. */
const epicBoons: Option[] = [
  boon('combat-prowess', 'Boon of Combat Prowess', [
    ANY_ABILITY,
    'Peerless Aim. When you miss with an attack roll, you can hit instead. Once you use this benefit, you can’t use it again until the start of your next turn.',
  ]),
  boon('dimensional-travel', 'Boon of Dimensional Travel', [
    ANY_ABILITY,
    'Blink Steps. Immediately after you take the Attack action or the Magic action, you can teleport up to 30 feet to an unoccupied space you can see.',
  ]),
  boon('fate', 'Boon of Fate', [
    ANY_ABILITY,
    'Improve Fate. When you or another creature within 60 feet of you succeeds on or fails a D20 Test, you can roll 2d4 and apply the total rolled as a bonus or penalty to the d20 roll. Once you use this benefit, you can’t use it again until you roll Initiative or finish a Short or Long Rest.',
  ]),
  boon('irresistible-offense', 'Boon of Irresistible Offense', [
    'Ability Score Increase. Increase your Strength or Dexterity score by 1, to a maximum of 30.',
    'Overcome Defenses. The Bludgeoning, Piercing, and Slashing damage you deal always ignores Resistance.',
    'Overwhelming Strike. When you roll a 20 on the d20 for an attack roll, you can deal extra damage to the target equal to the ability score increased by this feat. The extra damage’s type is the same as the attack’s type.',
  ], 'str', 'dex'),
  boon(SPELL_RECALL, 'Boon of Spell Recall', [
    'Ability Score Increase. Increase your Intelligence, Wisdom, or Charisma score by 1, to a maximum of 30.',
    'Free Casting. Whenever you cast a spell with a level 1–4 spell slot, roll 1d4. If the number you roll is the same as the slot’s level, the slot isn’t expended.',
  ], 'int', 'wis', 'cha'),
  boon('night-spirit', 'Boon of the Night Spirit', [
    ANY_ABILITY,
    'Merge with Shadows. While within Dim Light or Darkness, you can give yourself the Invisible condition as a Bonus Action. The condition ends on you immediately after you take an action, a Bonus Action, or a Reaction.',
    'Shadowy Form. While within Dim Light or Darkness, you have Resistance to all damage except Psychic and Radiant.',
  ]),
  boon('truesight', 'Boon of Truesight', [
    ANY_ABILITY,
    'Truesight. You have Truesight with a range of 60 feet.',
  ]),
];

/**
 * The level 19 feature of every class. `recommended` is the boon it suggests, by its full name. With
 * `spellcasting`, for a class that has that feature, Boon of Spell Recall is offered too.
 */
export const epicBoon = (className: string, recommended: string, { spellcasting = false } = {}): Feature => ({
  id: 'epic-boon',
  name: 'Epic Boon',
  level: 19,
  text: `You gain an Epic Boon feat (see “Feats”) or another feat of your choice for which you qualify. ${recommended} is recommended.`,
  choices: [
    {
      id: 'epic-boon',
      label: `${className} Epic Boon`,
      count: { 1: 1 },
      kind: 'plain',
      options: epicBoons.filter((o) => spellcasting || o.id !== SPELL_RECALL),
    },
  ],
});
