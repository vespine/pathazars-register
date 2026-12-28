import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { weaponOptions } from '../shared/weapons';

const barbarianSkills = skillOptions(
  'animal-handling', 'athletics', 'intimidation', 'nature', 'perception', 'survival',
);

const skillChoice: Choice = {
  id: 'skills',
  label: 'Barbarian skills',
  count: { 1: 2 },
  kind: 'skill',
  options: barbarianSkills,
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Barbarian starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    { id: 'a', name: 'A', text: 'Greataxe, 4 Handaxes, Explorer’s Pack, 15 GP' },
    { id: 'b', name: 'B', text: '75 GP' },
  ],
};

// A feature's own level hides its choices until then, so their counts start at 1.
export const barbarian: ClassDef = {
  id: 'barbarian',
  name: 'Barbarian',
  edition: '5.5e',
  source: 'srd',
  hitDie: 12,
  fixedHp: 7,
  saves: ['str', 'con'],
  weapons: ['Simple weapons', 'Martial weapons'],
  armor: ['light', 'medium'],
  shields: true,
  tools: [],
  suggestedScores: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'rage',
      name: 'Rage',
      level: 1,
      text: [
        'You can imbue yourself with a primal power called Rage, a force that grants you extraordinary might and resilience. You can enter it as a Bonus Action if you aren’t wearing Heavy armor.',
        'You can enter your Rage the number of times shown for your Barbarian level in the Rages column of the Barbarian Features table. You regain one expended use when you finish a Short Rest, and you regain all expended uses when you finish a Long Rest.',
        'While active, your Rage follows the rules below.',
        'Damage Resistance. You have Resistance to Bludgeoning, Piercing, and Slashing damage.',
        'Rage Damage. When you make an attack using Strength—with either a weapon or an Unarmed Strike—and deal damage to the target, you gain a bonus to the damage that increases as you gain levels as a Barbarian, as shown in the Rage Damage column of the Barbarian Features table.',
        'Strength Advantage. You have Advantage on Strength checks and Strength saving throws.',
        'No Concentration or Spells. You can’t maintain Concentration, and you can’t cast spells.',
        'Duration. The Rage lasts until the end of your next turn, and it ends early if you don Heavy armor or have the Incapacitated condition. If your Rage is still active on your next turn, you can extend the Rage for another round by doing one of the following:',
        '• Make an attack roll against an enemy.',
        '• Force an enemy to make a saving throw.',
        '• Take a Bonus Action to extend your Rage.',
        'Each time the Rage is extended, it lasts until the end of your next turn. You can maintain a Rage for up to 10 minutes.',
      ].join('\n'),
      column: { name: 'Rage Damage', values: { 1: '+2', 9: '+3', 16: '+4' } },
      tracker: { id: 'rage', name: 'Rages', max: { 1: 2, 3: 3, 6: 4, 12: 5, 17: 6 }, shortRest: 1, longRest: 'all' },
    },
    {
      id: 'unarmored-defense',
      name: 'Unarmored Defense',
      level: 1,
      text: 'While you aren’t wearing any armor, your base Armor Class equals 10 plus your Dexterity and Constitution modifiers. You can use a Shield and still gain this benefit.',
      effects: [{ kind: 'unarmoredAc', abilities: ['dex', 'con'] }],
    },
    {
      id: 'weapon-mastery',
      name: 'Weapon Mastery',
      level: 1,
      text: [
        'Your training with weapons allows you to use the mastery properties of two kinds of Simple or Martial Melee weapons of your choice, such as Greataxes and Handaxes. Whenever you finish a Long Rest, you can practice weapon drills and change one of those weapon choices.',
        'When you reach certain Barbarian levels, you gain the ability to use the mastery properties of more kinds of weapons, as shown in the Weapon Mastery column of the Barbarian Features table.',
      ].join('\n'),
      choices: [
        {
          id: 'weapon-mastery',
          label: 'Weapon Mastery',
          count: { 1: 2, 4: 3, 10: 4 },
          kind: 'plain',
          options: weaponOptions((w) => !w.ranged),
        },
      ],
    },
    {
      id: 'danger-sense',
      name: 'Danger Sense',
      level: 2,
      text: 'You gain an uncanny sense of when things aren’t as they should be, giving you an edge when you dodge perils. You have Advantage on Dexterity saving throws unless you have the Incapacitated condition.',
    },
    {
      id: 'reckless-attack',
      name: 'Reckless Attack',
      level: 2,
      text: 'You can throw aside all concern for defense to attack with increased ferocity. When you make your first attack roll on your turn, you can decide to attack recklessly. Doing so gives you Advantage on attack rolls using Strength until the start of your next turn, but attack rolls against you have Advantage during that time.',
    },
    {
      id: 'barbarian-subclass',
      name: 'Barbarian Subclass',
      level: 3,
      text: 'You gain a Barbarian subclass of your choice. The Path of the Berserker subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Barbarian levels. For the rest of your career, you gain each of your subclass’s features that are of your Barbarian level or lower.',
      choices: [
        { id: 'subclass', label: 'Barbarian subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    {
      id: 'primal-knowledge',
      name: 'Primal Knowledge',
      level: 3,
      text: [
        'You gain proficiency in another skill of your choice from the skill list available to Barbarians at level 1.',
        'In addition, while your Rage is active, you can channel primal power when you attempt certain tasks; whenever you make an ability check using one of the following skills, you can make it as a Strength check even if it normally uses a different ability: Acrobatics, Intimidation, Perception, Stealth, or Survival. When you use this ability, your Strength represents primal power coursing through you, honing your agility, bearing, and senses.',
      ].join('\n'),
      choices: [
        {
          id: 'primal-knowledge',
          label: 'Primal Knowledge skill',
          count: { 1: 1 },
          kind: 'skill',
          options: barbarianSkills,
        },
      ],
    },
    improvement('Barbarian', '8, 12, and 16'),
    {
      id: 'extra-attack',
      name: 'Extra Attack',
      level: 5,
      text: 'You can attack twice instead of once whenever you take the Attack action on your turn.',
    },
    {
      id: 'fast-movement',
      name: 'Fast Movement',
      level: 5,
      text: 'Your speed increases by 10 feet while you aren’t wearing Heavy armor.',
      effects: [{ kind: 'bonus', target: 'speed', value: 10, when: 'notHeavy' }],
    },
    {
      id: 'feral-instinct',
      name: 'Feral Instinct',
      level: 7,
      text: 'Your instincts are so honed that you have Advantage on Initiative rolls.',
    },
    {
      id: 'instinctive-pounce',
      name: 'Instinctive Pounce',
      level: 7,
      text: 'As part of the Bonus Action you take to enter your Rage, you can move up to half your Speed.',
    },
    laterImprovement(8),
    {
      id: 'brutal-strike',
      name: 'Brutal Strike',
      level: 9,
      text: [
        'If you use Reckless Attack, you can forgo any Advantage on one Strength-based attack roll of your choice on your turn. The chosen attack roll mustn’t have Disadvantage. If the chosen attack roll hits, the target takes an extra 1d10 damage of the same type dealt by the weapon or Unarmed Strike, and you can cause one Brutal Strike effect of your choice. You have the following effect options.',
        'Forceful Blow. The target is pushed 15 feet straight away from you. You can then move up to half your Speed straight toward the target without provoking Opportunity Attacks.',
        'Hamstring Blow. The target’s Speed is reduced by 15 feet until the start of your next turn. A target can be affected by only one Hamstring Blow at a time—the most recent one.',
      ].join('\n'),
    },
    {
      id: 'relentless-rage',
      name: 'Relentless Rage',
      level: 11,
      text: [
        'Your Rage can keep you fighting despite grievous wounds. If you drop to 0 Hit Points while your Rage is active and don’t die outright, you can make a DC 10 Constitution saving throw. If you succeed, your Hit Points instead change to a number equal to twice your Barbarian level.',
        'Each time you use this feature after the first, the DC increases by 5. When you finish a Short or Long Rest, the DC resets to 10.',
      ].join('\n'),
      // How many times it has been used since a rest, which sets the DC.
      tracker: {
        id: 'relentless-rage', name: 'Relentless Rage uses', mode: 'counter', max: null, shortRest: 'all', longRest: 'all',
      },
    },
    laterImprovement(12),
    {
      id: 'improved-brutal-strike',
      name: 'Improved Brutal Strike',
      level: 13,
      text: [
        'You have honed new ways to attack furiously. The following effects are now among your Brutal Strike options.',
        'Staggering Blow. The target has Disadvantage on the next saving throw it makes, and it can’t make Opportunity Attacks until the start of your next turn.',
        'Sundering Blow. Before the start of your next turn, the next attack roll made by another creature against the target gains a +5 bonus to the roll. An attack roll can gain only one Sundering Blow bonus.',
      ].join('\n'),
    },
    {
      id: 'persistent-rage',
      name: 'Persistent Rage',
      level: 15,
      text: [
        'When you roll Initiative, you can regain all expended uses of Rage. After you regain uses of Rage in this way, you can’t do so again until you finish a Long Rest.',
        'In addition, your Rage is so fierce that it now lasts for 10 minutes without you needing to do anything to extend it from round to round. Your Rage ends early if you have the Unconscious condition (not just the Incapacitated condition) or don Heavy armor.',
      ].join('\n'),
      tracker: { id: 'persistent-rage', name: 'Persistent Rage', max: { 1: 1 }, shortRest: 0, longRest: 'all' },
    },
    laterImprovement(16),
    {
      id: 'improved-brutal-strike-17',
      name: 'Improved Brutal Strike (level 17)',
      level: 17,
      text: 'The extra damage of your Brutal Strike increases to 2d10. In addition, you can use two different Brutal Strike effects whenever you use your Brutal Strike feature.',
    },
    {
      id: 'indomitable-might',
      name: 'Indomitable Might',
      level: 18,
      text: 'If your total for a Strength check or Strength saving throw is less than your Strength score, you can use that score in place of the total.',
    },
    epicBoon('Barbarian', 'Boon of Irresistible Offense'),
    {
      id: 'primal-champion',
      name: 'Primal Champion',
      level: 20,
      text: 'You embody primal power. Your Strength and Constitution scores increase by 4, to a maximum of 25.',
      effects: [
        { kind: 'ability', ability: 'str', value: 4, max: 25 },
        { kind: 'ability', ability: 'con', value: 4, max: 25 },
      ],
    },
  ],
};

export const berserker: Subclass = {
  id: 'berserker',
  name: 'Path of the Berserker',
  classId: 'barbarian',
  edition: '5.5e',
  source: 'srd',
  description: 'Channel Rage into Violent Fury\nBarbarians who walk the Path of the Berserker direct their Rage primarily toward violence. Their path is one of untrammeled fury, and they thrill in the chaos of battle as they allow their Rage to seize and empower them.',
  choices: [],
  features: [
    {
      id: 'frenzy',
      name: 'Frenzy',
      level: 3,
      text: 'If you use Reckless Attack while your Rage is active, you deal extra damage to the first target you hit on your turn with a Strength-based attack. To determine the extra damage, roll a number of d6s equal to your Rage Damage bonus, and add them together. The damage has the same type as the weapon or Unarmed Strike used for the attack.',
    },
    {
      id: 'mindless-rage',
      name: 'Mindless Rage',
      level: 6,
      text: 'You have Immunity to the Charmed and Frightened conditions while your Rage is active. If you’re Charmed or Frightened when you enter your Rage, the condition ends on you.',
    },
    {
      id: 'retaliation',
      name: 'Retaliation',
      level: 10,
      text: 'When you take damage from a creature that is within 5 feet of you, you can take a Reaction to make one melee attack against that creature, using a weapon or an Unarmed Strike.',
    },
    {
      id: 'intimidating-presence',
      name: 'Intimidating Presence',
      level: 14,
      text: [
        'As a Bonus Action, you can strike terror into others with your menacing presence and primal power. When you do so, each creature of your choice in a 30-foot Emanation originating from you must make a Wisdom saving throw (DC 8 plus your Strength modifier and Proficiency Bonus). On a failed save, a creature has the Frightened condition for 1 minute. At the end of each of the Frightened creature’s turns, the creature repeats the save, ending the effect on itself on a success.',
        'Once you use this feature, you can’t use it again until you finish a Long Rest unless you expend a use of your Rage (no action required) to restore your use of it.',
      ].join('\n'),
      tracker: {
        id: 'intimidating-presence', name: 'Intimidating Presence', max: { 1: 1 }, shortRest: 0, longRest: 'all',
      },
    },
  ],
};
