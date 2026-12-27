import type { Choice, ClassDef } from '../../../rules/types';
import { abilityScoreImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { meleeWeapons } from '../shared/weapons';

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
      tracker: { id: 'rage', name: 'Rages', max: { 1: 2, 3: 3 }, shortRest: 1, longRest: 'all' },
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
          count: { 1: 2, 4: 3 },
          kind: 'plain',
          options: meleeWeapons,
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
    {
      id: 'ability-score-improvement',
      name: 'Ability Score Improvement',
      level: 4,
      text: [
        'You gain the Ability Score Improvement feat (see “Feats”) or another feat of your choice for which you qualify. You gain this feature again at Barbarian levels 8, 12, and 16.',
        abilityScoreImprovement.text,
      ].join('\n'),
      choices: [
        {
          id: 'ability-score-improvement',
          label: 'Ability Score Improvement',
          count: { 1: 2 },
          maxEach: 2,
          kind: 'abilityBoost',
          options: [
            { id: 'str', name: 'Strength' },
            { id: 'dex', name: 'Dexterity' },
            { id: 'con', name: 'Constitution' },
            { id: 'int', name: 'Intelligence' },
            { id: 'wis', name: 'Wisdom' },
            { id: 'cha', name: 'Charisma' },
          ],
        },
      ],
    },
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
  ],
};
