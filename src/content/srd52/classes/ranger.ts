import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { cantripStyle, fightingStyles } from '../shared/fightingStyles';
import { languageChoice, rareLanguages } from '../shared/languages';
import { skillOptions } from '../shared/skills';
import { HALF_PREPARED, HALF_SLOTS } from '../shared/slots';
import { weaponOptions } from '../shared/weapons';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Ranger skills',
  count: { 1: 3 },
  kind: 'skill',
  options: skillOptions(
    'animal-handling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival',
  ),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Ranger starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    {
      id: 'a',
      name: 'A',
      text: 'Studded Leather Armor, Scimitar, Shortsword, Longbow, 20 Arrows, Quiver, Druidic Focus (sprig of mistletoe), Explorer’s Pack, 7 GP',
    },
    { id: 'b', name: 'B', text: '150 GP' },
  ],
};

const druidicWarrior = cantripStyle(
  'druidic-warrior',
  'Druidic Warrior',
  'You learn two Druid cantrips of your choice (see the Druid class’s section for a list of Druid spells). Guidance and Starry Wisp are recommended. The chosen cantrips count as Ranger spells for you, and Wisdom is your spellcasting ability for them. Whenever you gain a Ranger level, you can replace one of these cantrips with another Druid cantrip.',
  'druid',
);

// A feature's own level hides its choices and tracker until then, so their counts start at 1.
export const ranger: ClassDef = {
  id: 'ranger',
  name: 'Ranger',
  edition: '5.5e',
  source: 'srd',
  hitDie: 10,
  fixedHp: 6,
  saves: ['str', 'dex'],
  weapons: ['Simple weapons', 'Martial weapons'],
  armor: ['light', 'medium'],
  shields: true,
  tools: [],
  suggestedScores: { str: 12, dex: 15, con: 13, int: 8, wis: 14, cha: 10 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'spellcasting',
      name: 'Spellcasting',
      level: 1,
      text: [
        'You have learned to channel the magical essence of nature to cast spells. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Ranger spells, which appear in the Ranger spell list later in the class’s description.',
        'Spell Slots. The Ranger Features table shows how many spell slots you have to cast your level 1+ spells. You regain all expended slots when you finish a Long Rest.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To start, choose two level 1 Ranger spells. Cure Wounds and Ensnaring Strike are recommended.',
        'The number of spells on your list increases as you gain Ranger levels, as shown in the Prepared Spells column of the Ranger Features table. Whenever that number increases, choose additional Ranger spells until the number of spells on your list matches the number in the Ranger Features table. The chosen spells must be of a level for which you have spell slots. For example, if you’re a level 5 Ranger, your list of prepared spells can include six Ranger spells of level 1 or 2 in any combination.',
        'If another Ranger feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Ranger spells for you.',
        'Changing Your Prepared Spells. Whenever you finish a Long Rest, you can replace one spell on your list with another Ranger spell for which you have spell slots.',
        'Spellcasting Ability. Wisdom is your spellcasting ability for your Ranger spells.',
        'Spellcasting Focus. You can use a Druidic Focus as a Spellcasting Focus for your Ranger spells.',
      ].join('\n'),
      spellcasting: { ability: 'wis', slots: HALF_SLOTS, restore: 'long' },
      choices: [
        {
          id: 'prepared',
          label: 'Prepared Ranger spells',
          count: HALF_PREPARED,
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['ranger'] }, min: 1, max: 'slots' },
        },
      ],
    },
    {
      id: 'favored-enemy',
      name: 'Favored Enemy',
      level: 1,
      text: [
        'You always have the Hunter’s Mark spell prepared. You can cast it twice without expending a spell slot, and you regain all expended uses of this ability when you finish a Long Rest.',
        'The number of times you can cast the spell without a spell slot increases when you reach certain Ranger levels, as shown in the Favored Enemy column of the Ranger Features table.',
      ].join('\n'),
      effects: [
        {
          kind: 'spells',
          spells: { 1: ['hunters-mark'] },
          free: { uses: { byLevel: { 1: 2, 5: 3, 9: 4, 13: 5, 17: 6 } }, shortRest: 0, longRest: 'all' },
        },
      ],
      column: { name: 'Free castings', values: { 1: '2', 5: '3', 9: '4', 13: '5', 17: '6' } },
    },
    {
      id: 'weapon-mastery',
      name: 'Weapon Mastery',
      level: 1,
      text: [
        'Your training with weapons allows you to use the mastery properties of two kinds of weapons of your choice with which you have proficiency, such as Longbows and Shortswords.',
        'Whenever you finish a Long Rest, you can change the kinds of weapons you chose. For example, you could switch to using the mastery properties of Scimitars and Longswords.',
      ].join('\n'),
      choices: [
        {
          id: 'weapon-mastery',
          label: 'Weapon Mastery',
          count: { 1: 2 },
          kind: 'plain',
          options: weaponOptions(() => true),
        },
      ],
    },
    {
      id: 'deft-explorer',
      name: 'Deft Explorer',
      level: 2,
      text: [
        'Thanks to your travels, you gain the following benefits.',
        'Expertise. Choose one of your skill proficiencies with which you lack Expertise. You gain Expertise in that skill.',
        'Languages. You know two languages of your choice from the language tables in “Character Creation.”',
      ].join('\n'),
      choices: [
        { id: 'deft-explorer-expertise', label: 'Deft Explorer: Expertise', count: { 1: 1 }, kind: 'expertise', options: [] },
        {
          id: 'deft-explorer-languages',
          label: 'Deft Explorer: languages',
          count: { 1: 2 },
          kind: 'language',
          options: [...languageChoice.options, ...rareLanguages],
        },
      ],
    },
    {
      id: 'fighting-style',
      name: 'Fighting Style',
      level: 2,
      text: 'You gain a Fighting Style feat of your choice (see “Feats”). Instead of choosing one of those feats, you can choose Druidic Warrior.',
      choices: [
        {
          id: 'fighting-style',
          label: 'Fighting Style',
          count: { 1: 1 },
          kind: 'plain',
          distinct: 'fighting-style',
          options: [...fightingStyles, druidicWarrior],
        },
      ],
    },
    {
      id: 'ranger-subclass',
      name: 'Ranger Subclass',
      level: 3,
      text: 'You gain a Ranger subclass of your choice. The Hunter subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Ranger levels. For the rest of your career, you gain each of your subclass’s features that are of your Ranger level or lower.',
      choices: [
        { id: 'subclass', label: 'Ranger subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Ranger', '8, 12, and 16'),
    {
      id: 'extra-attack',
      name: 'Extra Attack',
      level: 5,
      text: 'You can attack twice instead of once whenever you take the Attack action on your turn.',
    },
    {
      id: 'roving',
      name: 'Roving',
      level: 6,
      text: 'Your Speed increases by 10 feet while you aren’t wearing Heavy armor. You also have a Climb Speed and a Swim Speed equal to your Speed.',
      effects: [{ kind: 'bonus', target: 'speed', value: 10, when: 'notHeavy' }],
    },
    laterImprovement(8),
    {
      id: 'expertise',
      name: 'Expertise',
      level: 9,
      text: 'Choose two of your skill proficiencies with which you lack Expertise. You gain Expertise in those skills.',
      choices: [{ id: 'expertise', label: 'Expertise', count: { 1: 2 }, kind: 'expertise', options: [] }],
    },
    {
      id: 'tireless',
      name: 'Tireless',
      level: 10,
      text: [
        'Primal forces now help fuel you on your journeys, granting you the following benefits.',
        'Temporary Hit Points. As a Magic action, you can give yourself a number of Temporary Hit Points equal to 1d8 plus your Wisdom modifier (minimum of 1). You can use this action a number of times equal to your Wisdom modifier (minimum of once), and you regain all expended uses when you finish a Long Rest.',
        'Decrease Exhaustion. Whenever you finish a Short Rest, your Exhaustion level, if any, decreases by 1.',
      ].join('\n'),
      tracker: {
        id: 'tireless', name: 'Tireless', max: { ability: 'wis', min: 1 }, shortRest: 0, longRest: 'all',
        note: 'Each gives 1d8 + your Wisdom modifier in Temporary Hit Points.',
      },
    },
    laterImprovement(12),
    {
      id: 'relentless-hunter',
      name: 'Relentless Hunter',
      level: 13,
      text: 'Taking damage can’t break your Concentration on Hunter’s Mark.',
    },
    {
      id: 'natures-veil',
      name: 'Nature’s Veil',
      level: 14,
      text: [
        'You invoke spirits of nature to magically hide yourself. As a Bonus Action, you can give yourself the Invisible condition until the end of your next turn.',
        'You can use this feature a number of times equal to your Wisdom modifier (minimum of once), and you regain all expended uses when you finish a Long Rest.',
      ].join('\n'),
      tracker: { id: 'natures-veil', name: 'Nature’s Veil', max: { ability: 'wis', min: 1 }, shortRest: 0, longRest: 'all' },
    },
    laterImprovement(16),
    {
      id: 'precise-hunter',
      name: 'Precise Hunter',
      level: 17,
      text: 'You have Advantage on attack rolls against the creature currently marked by your Hunter’s Mark.',
    },
    {
      id: 'feral-senses',
      name: 'Feral Senses',
      level: 18,
      text: 'Your connection to the forces of nature grants you Blindsight with a range of 30 feet.',
    },
    epicBoon('Ranger', 'Boon of Dimensional Travel', { spellcasting: true }),
    {
      id: 'foe-slayer',
      name: 'Foe Slayer',
      level: 20,
      text: 'The damage die of your Hunter’s Mark is a d10 rather than a d6.',
    },
  ],
};

export const hunter: Subclass = {
  id: 'hunter',
  name: 'Hunter',
  classId: 'ranger',
  edition: '5.5e',
  source: 'srd',
  description: [
    'Protect Nature and People from Destruction',
    'You stalk prey in the wilds and elsewhere, using your abilities as a Hunter to protect nature and people everywhere from forces that would destroy them.',
  ].join('\n'),
  choices: [],
  features: [
    {
      id: 'hunters-lore',
      name: 'Hunter’s Lore',
      level: 3,
      text: 'You can call on the forces of nature to reveal certain strengths and weaknesses of your prey. While a creature is marked by your Hunter’s Mark, you know whether that creature has any Immunities, Resistances, or Vulnerabilities, and if the creature has any, you know what they are.',
    },
    {
      id: 'hunters-prey',
      name: 'Hunter’s Prey',
      level: 3,
      text: 'You gain one of the following feature options of your choice. Whenever you finish a Short or Long Rest, you can replace the chosen option with the other one.',
      choices: [
        {
          id: 'hunters-prey',
          label: 'Hunter’s Prey',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'colossus-slayer',
              name: 'Colossus Slayer',
              text: 'Your tenacity can wear down even the most resilient foes. When you hit a creature with a weapon, the weapon deals an extra 1d8 damage to the target if it’s missing any of its Hit Points. You can deal this extra damage only once per turn.',
            },
            {
              id: 'horde-breaker',
              name: 'Horde Breaker',
              text: 'Once on each of your turns when you make an attack with a weapon, you can make another attack with the same weapon against a different creature that is within 5 feet of the original target, that is within the weapon’s range, and that you haven’t attacked this turn.',
            },
          ],
        },
      ],
    },
    {
      id: 'defensive-tactics',
      name: 'Defensive Tactics',
      level: 7,
      text: 'You gain one of the following feature options of your choice. Whenever you finish a Short or Long Rest, you can replace the chosen option with the other one.',
      choices: [
        {
          id: 'defensive-tactics',
          label: 'Defensive Tactics',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'escape-the-horde',
              name: 'Escape the Horde',
              text: 'Opportunity Attacks have Disadvantage against you.',
            },
            {
              id: 'multiattack-defense',
              name: 'Multiattack Defense',
              text: 'When a creature hits you with an attack roll, that creature has Disadvantage on all other attack rolls against you this turn.',
            },
          ],
        },
      ],
    },
    {
      id: 'superior-hunters-prey',
      name: 'Superior Hunter’s Prey',
      level: 11,
      text: 'Once per turn when you deal damage to a creature marked by your Hunter’s Mark, you can also deal that spell’s extra damage to a different creature that you can see within 30 feet of the first creature.',
    },
    {
      id: 'superior-hunters-defense',
      name: 'Superior Hunter’s Defense',
      level: 15,
      text: 'When you take damage, you can take a Reaction to give yourself Resistance to that damage and any other damage of the same type until the end of the current turn.',
    },
  ],
};
