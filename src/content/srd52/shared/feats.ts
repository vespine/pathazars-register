import type { Choice, Feature, Option } from '../../../rules/types';
import { abilityOptions } from './abilities';
import { spellAbilityChoice } from './lineages';
import { skillOptions } from './skills';
import { allTools } from './tools';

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

const LISTS = { cleric: 'Cleric', druid: 'Druid', wizard: 'Wizard' };

/** Magic Initiate, for one of its three lists. It can be taken again only for another, so each is a feat of its own. */
export function magicInitiate(list: keyof typeof LISTS): Feature {
  const name = `Magic Initiate (${LISTS[list]})`;
  return {
    id: `magic-initiate-${list}`,
    name,
    level: 1,
    text: [
      'You gain the following benefits.',
      'Two Cantrips. You learn two cantrips of your choice from the Cleric, Druid, or Wizard spell list. Intelligence, Wisdom, or Charisma is your spellcasting ability for this feat’s spells (choose when you select this feat).',
      'Level 1 Spell. Choose a level 1 spell from the same list you selected for this feat’s cantrips. You always have that spell prepared. You can cast it once without a spell slot, and you regain the ability to cast it in that way when you finish a Long Rest. You can also cast the spell using any spell slots you have.',
      'Spell Change. Whenever you gain a new level, you can replace one of the spells you chose for this feat with a different spell of the same level from the chosen spell list.',
      'Repeatable. You can take this feat more than once, but you must choose a different spell list each time.',
    ].join('\n'),
    choices: [
      {
        id: 'cantrips',
        label: `${name} cantrips`,
        count: { 1: 2 },
        kind: 'spell',
        options: [],
        spells: { lists: { 1: [list] }, min: 0, max: 0 },
      },
      {
        id: 'level-1-spell',
        label: `${name} level 1 spell`,
        count: { 1: 1 },
        kind: 'spell',
        options: [],
        spells: { lists: { 1: [list] }, min: 1, max: 1 },
        always: true,
        free: { uses: 1, shortRest: 0, longRest: 'all' },
      },
      spellAbilityChoice(name, 'int', 'wis', 'cha'),
    ],
  };
}

export const skilled: Feature = {
  id: 'skilled',
  name: 'Skilled',
  level: 1,
  text: [
    'You gain proficiency in any combination of three skills or tools of your choice.',
    'Repeatable. You can take this feat more than once.',
  ].join('\n'),
  choices: [
    {
      id: 'skilled',
      label: 'Skilled',
      count: { 1: 3 },
      // The kind that never offers what he already has, tools included.
      kind: 'skill',
      options: [
        ...skillOptions(),
        ...allTools.map((o): Option => ({ ...o, effects: [{ kind: 'training', training: { tools: [o.name] } }] })),
      ],
    },
  ],
};

/** Every Origin feat, for a choice that offers them. An option's id is that of the feat. */
export const originFeats: Option[] = [
  alert, magicInitiate('cleric'), magicInitiate('druid'), magicInitiate('wizard'), savageAttacker, skilled,
].map(({ level: _, ...feat }) => feat);

const RAISE_SCORES =
  'Increase one ability score of your choice by 2, or increase two ability scores of your choice by 1. This feat can’t increase an ability score above 20.';

const improvementChoice = (id: string, label: string): Choice => ({
  id, label, count: { 1: 2 }, maxEach: 2, kind: 'abilityBoost', options: abilityOptions(),
});

/** The level 4 feature of every class. `laterLevels` is where it comes again, such as '8, 12, and 16'. */
export const improvement = (className: string, laterLevels: string): Feature => ({
  id: 'ability-score-improvement',
  name: 'Ability Score Improvement',
  level: 4,
  text: [
    `You gain the Ability Score Improvement feat (see “Feats”) or another feat of your choice for which you qualify. You gain this feature again at ${className} levels ${laterLevels}.`,
    RAISE_SCORES,
  ].join('\n'),
  choices: [improvementChoice('ability-score-improvement', 'Ability Score Improvement')],
});

/** The same feature at one of its later levels, with ids of its own. The level in its name tells them apart in lists. */
export const laterImprovement = (level: number): Feature => {
  const id = `ability-score-improvement-${level}`;
  const name = `Ability Score Improvement (level ${level})`;
  return {
    id,
    name,
    level,
    text: RAISE_SCORES,
    choices: [improvementChoice(id, name)],
  };
};
