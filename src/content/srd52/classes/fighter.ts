import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { fightingStyles } from '../shared/fightingStyles';
import { skillOptions } from '../shared/skills';
import { weaponOptions } from '../shared/weapons';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Fighter skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions(
    'acrobatics', 'animal-handling', 'athletics', 'history', 'insight',
    'intimidation', 'perception', 'persuasion', 'survival',
  ),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Fighter starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    { id: 'a', name: 'A', text: 'Chain Mail, Greatsword, Flail, 8 Javelins, Dungeoneer’s Pack, 4 GP' },
    {
      id: 'b',
      name: 'B',
      text: 'Studded Leather Armor, Scimitar, Shortsword, Longbow, 20 Arrows, Quiver, Dungeoneer’s Pack, 11 GP',
    },
    { id: 'c', name: 'C', text: '155 GP' },
  ],
};

/** The same style can't be taken twice. */
const styleChoice = (id: string, label: string): Choice => ({
  id, label, count: { 1: 1 }, kind: 'plain', distinct: 'fighting-style', options: fightingStyles,
});

// A feature's own level hides its choices until then, so their counts start at 1.
export const fighter: ClassDef = {
  id: 'fighter',
  name: 'Fighter',
  edition: '5.5e',
  source: 'srd',
  hitDie: 10,
  fixedHp: 6,
  saves: ['str', 'con'],
  weapons: ['Simple weapons', 'Martial weapons'],
  armor: ['light', 'medium', 'heavy'],
  shields: true,
  tools: [],
  suggestedScores: { str: 15, dex: 14, con: 13, int: 8, wis: 10, cha: 12 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'fighting-style',
      name: 'Fighting Style',
      level: 1,
      text: [
        'You have honed your martial prowess and gain a Fighting Style feat of your choice (see “Feats”). Defense is recommended.',
        'Whenever you gain a Fighter level, you can replace the feat you chose with a different Fighting Style feat.',
      ].join('\n'),
      choices: [styleChoice('fighting-style', 'Fighting Style')],
    },
    {
      id: 'second-wind',
      name: 'Second Wind',
      level: 1,
      text: [
        'You have a limited well of physical and mental stamina that you can draw on. As a Bonus Action, you can use it to regain Hit Points equal to 1d10 plus your Fighter level.',
        'You can use this feature twice. You regain one expended use when you finish a Short Rest, and you regain all expended uses when you finish a Long Rest.',
        'When you reach certain Fighter levels, you gain more uses of this feature, as shown in the Second Wind column of the Fighter Features table.',
      ].join('\n'),
      tracker: { id: 'second-wind', name: 'Second Wind', max: { 1: 2, 4: 3, 10: 4 }, shortRest: 1, longRest: 'all' },
    },
    {
      id: 'weapon-mastery',
      name: 'Weapon Mastery',
      level: 1,
      text: [
        'Your training with weapons allows you to use the mastery properties of three kinds of Simple or Martial weapons of your choice. Whenever you finish a Long Rest, you can practice weapon drills and change one of those weapon choices.',
        'When you reach certain Fighter levels, you gain the ability to use the mastery properties of more kinds of weapons, as shown in the Weapon Mastery column of the Fighter Features table.',
      ].join('\n'),
      choices: [
        {
          id: 'weapon-mastery',
          label: 'Weapon Mastery',
          count: { 1: 3, 4: 4, 10: 5, 16: 6 },
          kind: 'plain',
          options: weaponOptions(() => true),
        },
      ],
    },
    {
      id: 'action-surge',
      name: 'Action Surge',
      level: 2,
      text: [
        'You can push yourself beyond your normal limits for a moment. On your turn, you can take one additional action, except the Magic action.',
        'Once you use this feature, you can’t do so again until you finish a Short or Long Rest. Starting at level 17, you can use it twice before a rest but only once on a turn.',
      ].join('\n'),
      tracker: { id: 'action-surge', name: 'Action Surge', max: { 1: 1, 17: 2 }, shortRest: 'all', longRest: 'all' },
    },
    {
      id: 'tactical-mind',
      name: 'Tactical Mind',
      level: 2,
      text: 'You have a mind for tactics on and off the battlefield. When you fail an ability check, you can expend a use of your Second Wind to push yourself toward success. Rather than regaining Hit Points, you roll 1d10 and add the number rolled to the ability check, potentially turning it into a success. If the check still fails, this use of Second Wind isn’t expended.',
    },
    {
      id: 'fighter-subclass',
      name: 'Fighter Subclass',
      level: 3,
      text: 'You gain a Fighter subclass of your choice. The Champion subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Fighter levels. For the rest of your career, you gain each of your subclass’s features that are of your Fighter level or lower.',
      choices: [
        { id: 'subclass', label: 'Fighter subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Fighter', '6, 8, 12, 14, and 16'),
    {
      id: 'extra-attack',
      name: 'Extra Attack',
      level: 5,
      text: 'You can attack twice instead of once whenever you take the Attack action on your turn.',
    },
    {
      id: 'tactical-shift',
      name: 'Tactical Shift',
      level: 5,
      text: 'Whenever you activate your Second Wind with a Bonus Action, you can move up to half your Speed without provoking Opportunity Attacks.',
    },
    laterImprovement(6),
    laterImprovement(8),
    {
      id: 'indomitable',
      name: 'Indomitable',
      level: 9,
      text: [
        'If you fail a saving throw, you can reroll it with a bonus equal to your Fighter level. You must use the new roll, and you can’t use this feature again until you finish a Long Rest.',
        'You can use this feature twice before a Long Rest starting at level 13 and three times before a Long Rest starting at level 17.',
      ].join('\n'),
      tracker: { id: 'indomitable', name: 'Indomitable', max: { 1: 1, 13: 2, 17: 3 }, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'tactical-master',
      name: 'Tactical Master',
      level: 9,
      text: 'When you attack with a weapon whose mastery property you can use, you can replace that property with the Push, Sap, or Slow property for that attack.',
    },
    {
      id: 'two-extra-attacks',
      name: 'Two Extra Attacks',
      level: 11,
      text: 'You can attack three times instead of once whenever you take the Attack action on your turn.',
    },
    laterImprovement(12),
    {
      id: 'studied-attacks',
      name: 'Studied Attacks',
      level: 13,
      text: 'You study your opponents and learn from each attack you make. If you make an attack roll against a creature and miss, you have Advantage on your next attack roll against that creature before the end of your next turn.',
    },
    laterImprovement(14),
    laterImprovement(16),
    epicBoon('Fighter', 'Boon of Combat Prowess'),
    {
      id: 'three-extra-attacks',
      name: 'Three Extra Attacks',
      level: 20,
      text: 'You can attack four times instead of once whenever you take the Attack action on your turn.',
    },
  ],
};

export const champion: Subclass = {
  id: 'champion',
  name: 'Champion',
  classId: 'fighter',
  edition: '5.5e',
  source: 'srd',
  description: 'Pursue Physical Excellence in Combat\nA Champion focuses on the development of martial prowess in a relentless pursuit of victory. Champions combine rigorous training with physical excellence to deal devastating blows, withstand peril, and garner glory. Whether in athletic contests or bloody battle, Champions strive for the crown of the victor.',
  choices: [],
  features: [
    {
      id: 'improved-critical',
      name: 'Improved Critical',
      level: 3,
      text: 'Your attack rolls with weapons and Unarmed Strikes can score a Critical Hit on a roll of 19 or 20 on the d20.',
    },
    {
      id: 'remarkable-athlete',
      name: 'Remarkable Athlete',
      level: 3,
      text: [
        'Thanks to your athleticism, you have Advantage on Initiative rolls and Strength (Athletics) checks.',
        'In addition, immediately after you score a Critical Hit, you can move up to half your Speed without provoking Opportunity Attacks.',
      ].join('\n'),
    },
    {
      id: 'additional-fighting-style',
      name: 'Additional Fighting Style',
      level: 7,
      text: 'You gain another Fighting Style feat of your choice.',
      choices: [styleChoice('additional-fighting-style', 'Additional Fighting Style')],
    },
    {
      id: 'heroic-warrior',
      name: 'Heroic Warrior',
      level: 10,
      text: 'The thrill of battle drives you toward victory. During combat, you can give yourself Heroic Inspiration whenever you start your turn without it.',
    },
    {
      id: 'superior-critical',
      name: 'Superior Critical',
      level: 15,
      text: 'Your attack rolls with weapons and Unarmed Strikes can now score a Critical Hit on a roll of 18–20 on the d20.',
    },
    {
      id: 'survivor',
      name: 'Survivor',
      level: 18,
      text: [
        'You attain the pinnacle of resilience in battle, giving you these benefits.',
        'Defy Death. You have Advantage on Death Saving Throws. Moreover, when you roll 18–20 on a Death Saving Throw, you gain the benefit of rolling a 20 on it.',
        'Heroic Rally. At the start of each of your turns, you regain Hit Points equal to 5 plus your Constitution modifier if you are Bloodied and have at least 1 Hit Point.',
      ].join('\n'),
    },
  ],
};
