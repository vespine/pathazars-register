import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { artisansTools, musicalInstruments } from '../shared/tools';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Monk skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions('acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'),
};

const toolChoice: Choice = {
  id: 'tool',
  label: 'Monk tool',
  count: { 1: 1 },
  kind: 'tool',
  options: [...artisansTools, ...musicalInstruments],
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Monk starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    {
      id: 'a',
      name: 'A',
      text: 'Spear, 5 Daggers, Artisan’s Tools or Musical Instrument chosen for the tool proficiency above, Explorer’s Pack, 11 GP',
    },
    { id: 'b', name: 'B', text: '50 GP' },
  ],
};

// A feature's own level hides its choices until then, so their counts start at 1.
export const monk: ClassDef = {
  id: 'monk',
  name: 'Monk',
  edition: '5.5e',
  source: 'srd',
  hitDie: 8,
  fixedHp: 5,
  saves: ['str', 'dex'],
  weapons: ['Simple weapons', 'Martial weapons that have the Light property'],
  armor: [],
  shields: false,
  tools: [],
  suggestedScores: { str: 12, dex: 15, con: 13, int: 10, wis: 14, cha: 8 },
  choices: [skillChoice, toolChoice, equipmentChoice],
  features: [
    {
      id: 'martial-arts',
      name: 'Martial Arts',
      level: 1,
      text: [
        'Your practice of martial arts gives you mastery of combat styles that use your Unarmed Strike and Monk weapons, which are the following:',
        '• Simple Melee weapons',
        '• Martial Melee weapons that have the Light property',
        'You gain the following benefits while you are unarmed or wielding only Monk weapons and you aren’t wearing armor or wielding a Shield.',
        'Bonus Unarmed Strike. You can make an Unarmed Strike as a Bonus Action.',
        'Martial Arts Die. You can roll 1d6 in place of the normal damage of your Unarmed Strike or Monk weapons. This die changes as you gain Monk levels, as shown in the Martial Arts column of the Monk Features table.',
        'Dexterous Attacks. You can use your Dexterity modifier instead of your Strength modifier for the attack and damage rolls of your Unarmed Strikes and Monk weapons. In addition, when you use the Grapple or Shove option of your Unarmed Strike, you can use your Dexterity modifier instead of your Strength modifier to determine the save DC.',
      ].join('\n'),
      column: { name: 'Martial Arts die', values: { 1: '1d6', 5: '1d8', 11: '1d10', 17: '1d12' } },
    },
    {
      id: 'unarmored-defense',
      name: 'Unarmored Defense',
      level: 1,
      text: 'While you aren’t wearing armor or wielding a Shield, your base Armor Class equals 10 plus your Dexterity and Wisdom modifiers.',
      effects: [{ kind: 'unarmoredAc', abilities: ['dex', 'wis'], shield: false }],
    },
    {
      id: 'monks-focus',
      name: 'Monk’s Focus',
      level: 2,
      text: [
        'Your focus and martial training allow you to harness a well of extraordinary energy within yourself. This energy is represented by Focus Points. Your Monk level determines the number of points you have, as shown in the Focus Points column of the Monk Features table.',
        'You can expend these points to enhance or fuel certain Monk features. You start knowing three such features: Flurry of Blows, Patient Defense, and Step of the Wind, each of which is detailed below.',
        'When you expend a Focus Point, it is unavailable until you finish a Short or Long Rest, at the end of which you regain all your expended points.',
        'Some features that use Focus Points require your target to make a saving throw. The save DC equals 8 plus your Wisdom modifier and Proficiency Bonus.',
        'Flurry of Blows. You can expend 1 Focus Point to make two Unarmed Strikes as a Bonus Action.',
        'Patient Defense. You can take the Disengage action as a Bonus Action. Alternatively, you can expend 1 Focus Point to take both the Disengage and the Dodge actions as a Bonus Action.',
        'Step of the Wind. You can take the Dash action as a Bonus Action. Alternatively, you can expend 1 Focus Point to take both the Disengage and Dash actions as a Bonus Action, and your jump distance is doubled for the turn.',
      ].join('\n'),
      tracker: { id: 'focus-points', name: 'Focus Points', max: { perLevel: 1 }, shortRest: 'all', longRest: 'all' },
    },
    {
      id: 'unarmored-movement',
      name: 'Unarmored Movement',
      level: 2,
      text: 'Your speed increases by 10 feet while you aren’t wearing armor or wielding a Shield. This bonus increases when you reach certain Monk levels, as shown on the Monk Features table.',
      column: {
        name: 'Speed bonus without armour or Shield',
        values: { 2: '+10 ft.', 6: '+15 ft.', 10: '+20 ft.', 14: '+25 ft.', 18: '+30 ft.' },
      },
      effects: [
        {
          kind: 'bonus', target: 'speed', value: { byLevel: { 1: 10, 6: 15, 10: 20, 14: 25, 18: 30 } },
          when: 'unarmoredNoShield',
        },
      ],
    },
    {
      id: 'uncanny-metabolism',
      name: 'Uncanny Metabolism',
      level: 2,
      text: [
        'When you roll Initiative, you can regain all expended Focus Points. When you do so, roll your Martial Arts die, and regain a number of Hit Points equal to your Monk level plus the number rolled.',
        'Once you use this feature, you can’t use it again until you finish a Long Rest.',
      ].join('\n'),
      tracker: { id: 'uncanny-metabolism', name: 'Uncanny Metabolism', max: { 1: 1 }, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'deflect-attacks',
      name: 'Deflect Attacks',
      level: 3,
      text: [
        'When an attack roll hits you and its damage includes Bludgeoning, Piercing, or Slashing damage, you can take a Reaction to reduce the attack’s total damage against you. The reduction equals 1d10 plus your Dexterity modifier and Monk level.',
        'If you reduce the damage to 0, you can expend 1 Focus Point to redirect some of the attack’s force. If you do so, choose a creature you can see within 5 feet of yourself if the attack was a melee attack or a creature you can see within 60 feet of yourself that isn’t behind Total Cover if the attack was a ranged attack. That creature must succeed on a Dexterity saving throw or take damage equal to two rolls of your Martial Arts die plus your Dexterity modifier. The damage is the same type dealt by the attack.',
      ].join('\n'),
    },
    {
      id: 'monk-subclass',
      name: 'Monk Subclass',
      level: 3,
      text: 'You gain a Monk subclass of your choice. The Warrior of the Open Hand subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Monk levels. For the rest of your career, you gain each of your subclass’s features that are of your Monk level or lower.',
      choices: [
        { id: 'subclass', label: 'Monk subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Monk', '8, 12, and 16'),
    {
      id: 'slow-fall',
      name: 'Slow Fall',
      level: 4,
      text: 'You can take a Reaction when you fall to reduce any damage you take from the fall by an amount equal to five times your Monk level.',
    },
    {
      id: 'extra-attack',
      name: 'Extra Attack',
      level: 5,
      text: 'You can attack twice instead of once whenever you take the Attack action on your turn.',
    },
    {
      id: 'stunning-strike',
      name: 'Stunning Strike',
      level: 5,
      text: 'Once per turn when you hit a creature with a Monk weapon or an Unarmed Strike, you can expend 1 Focus Point to attempt a stunning strike. The target must make a Constitution saving throw. On a failed save, the target has the Stunned condition until the start of your next turn. On a successful save, the target’s Speed is halved until the start of your next turn, and the next attack roll made against the target before then has Advantage.',
    },
    {
      id: 'empowered-strikes',
      name: 'Empowered Strikes',
      level: 6,
      text: 'Whenever you deal damage with your Unarmed Strike, it can deal your choice of Force damage or its normal damage type.',
    },
    {
      id: 'evasion',
      name: 'Evasion',
      level: 7,
      text: [
        'When you’re subjected to an effect that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed on the saving throw and only half damage if you fail.',
        'You don’t benefit from this feature if you have the Incapacitated condition.',
      ].join('\n'),
    },
    laterImprovement(8),
    {
      id: 'acrobatic-movement',
      name: 'Acrobatic Movement',
      level: 9,
      text: 'While you aren’t wearing armor or wielding a Shield, you gain the ability to move along vertical surfaces and across liquids on your turn without falling during the movement.',
    },
    {
      id: 'heightened-focus',
      name: 'Heightened Focus',
      level: 10,
      text: [
        'Your Flurry of Blows, Patient Defense, and Step of the Wind gain the following benefits.',
        'Flurry of Blows. You can expend 1 Focus Point to use Flurry of Blows and make three Unarmed Strikes with it instead of two.',
        'Patient Defense. When you expend a Focus Point to use Patient Defense, you gain a number of Temporary Hit Points equal to two rolls of your Martial Arts die.',
        'Step of the Wind. When you expend a Focus Point to use Step of the Wind, you can choose a willing creature within 5 feet of yourself that is Large or smaller. You move the creature with you until the end of your turn. The creature’s movement doesn’t provoke Opportunity Attacks.',
      ].join('\n'),
    },
    {
      id: 'self-restoration',
      name: 'Self-Restoration',
      level: 10,
      text: [
        'Through sheer force of will, you can remove one of the following conditions from yourself at the end of each of your turns: Charmed, Frightened, or Poisoned.',
        'In addition, forgoing food and drink doesn’t give you levels of Exhaustion.',
      ].join('\n'),
    },
    laterImprovement(12),
    {
      id: 'deflect-energy',
      name: 'Deflect Energy',
      level: 13,
      text: 'You can now use your Deflect Attacks feature against attacks that deal any damage type, not just Bludgeoning, Piercing, or Slashing.',
    },
    {
      id: 'disciplined-survivor',
      name: 'Disciplined Survivor',
      level: 14,
      text: [
        'Your physical and mental discipline grant you proficiency in all saving throws.',
        'Additionally, whenever you make a saving throw and fail, you can expend 1 Focus Point to reroll it, and you must use the new roll.',
      ].join('\n'),
      effects: [{ kind: 'training', training: { saves: ['str', 'dex', 'con', 'int', 'wis', 'cha'] } }],
    },
    {
      id: 'perfect-focus',
      name: 'Perfect Focus',
      level: 15,
      text: 'When you roll Initiative and don’t use Uncanny Metabolism, you regain expended Focus Points until you have 4 if you have 3 or fewer.',
    },
    laterImprovement(16),
    {
      id: 'superior-defense',
      name: 'Superior Defense',
      level: 18,
      text: 'At the start of your turn, you can expend 3 Focus Points to bolster yourself against harm for 1 minute or until you have the Incapacitated condition. During that time, you have Resistance to all damage except Force damage.',
    },
    epicBoon('Monk', 'Boon of Irresistible Offense'),
    {
      id: 'body-and-mind',
      name: 'Body and Mind',
      level: 20,
      text: 'You have developed your body and mind to new heights. Your Dexterity and Wisdom scores increase by 4, to a maximum of 25.',
      effects: [
        { kind: 'ability', ability: 'dex', value: 4, max: 25 },
        { kind: 'ability', ability: 'wis', value: 4, max: 25 },
      ],
    },
  ],
};

export const openHand: Subclass = {
  id: 'open-hand',
  name: 'Warrior of the Open Hand',
  classId: 'monk',
  edition: '5.5e',
  source: 'srd',
  description: 'Master Unarmed Combat Techniques\nWarriors of the Open Hand are masters of unarmed combat. They learn techniques to push and trip their opponents and manipulate their own energy to protect themselves from harm.',
  choices: [],
  features: [
    {
      id: 'open-hand-technique',
      name: 'Open Hand Technique',
      level: 3,
      text: [
        'Whenever you hit a creature with an attack granted by your Flurry of Blows, you can impose one of the following effects on that target.',
        'Addle. The target can’t make Opportunity Attacks until the start of its next turn.',
        'Push. The target must succeed on a Strength saving throw or be pushed up to 15 feet away from you.',
        'Topple. The target must succeed on a Dexterity saving throw or have the Prone condition.',
      ].join('\n'),
    },
    {
      id: 'wholeness-of-body',
      name: 'Wholeness of Body',
      level: 6,
      text: [
        'You gain the ability to heal yourself. As a Bonus Action, you can roll your Martial Arts die. You regain a number of Hit Points equal to the number rolled plus your Wisdom modifier (minimum of 1 Hit Point regained).',
        'You can use this feature a number of times equal to your Wisdom modifier (minimum of once), and you regain all expended uses when you finish a Long Rest.',
      ].join('\n'),
      tracker: {
        id: 'wholeness-of-body', name: 'Wholeness of Body', max: { ability: 'wis', min: 1 }, shortRest: 0, longRest: 'all',
      },
    },
    {
      id: 'fleet-step',
      name: 'Fleet Step',
      level: 11,
      text: 'When you take a Bonus Action other than Step of the Wind, you can also use Step of the Wind immediately after that Bonus Action.',
    },
    {
      id: 'quivering-palm',
      name: 'Quivering Palm',
      level: 17,
      text: [
        'You gain the ability to set up lethal vibrations in someone’s body. When you hit a creature with an Unarmed Strike, you can expend 4 Focus Points to start these imperceptible vibrations, which last for a number of days equal to your Monk level. The vibrations are harmless unless you take an action to end them. Alternatively, when you take the Attack action on your turn, you can forgo one of the attacks to end the vibrations. To end them, you and the target must be on the same plane of existence. When you end them, the target must make a Constitution saving throw, taking 10d12 Force damage on a failed save or half as much damage on a successful one.',
        'You can have only one creature under the effect of this feature at a time. You can end the vibrations harmlessly (no action required).',
      ].join('\n'),
    },
  ],
};
