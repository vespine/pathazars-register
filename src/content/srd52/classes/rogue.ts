import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { languageChoice, rareLanguages } from '../shared/languages';
import { skillOptions } from '../shared/skills';
import { weaponOptions } from '../shared/weapons';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Rogue skills',
  count: { 1: 4 },
  kind: 'skill',
  options: skillOptions(
    'acrobatics', 'athletics', 'deception', 'insight', 'intimidation',
    'investigation', 'perception', 'persuasion', 'sleight-of-hand', 'stealth',
  ),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Rogue starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    {
      id: 'a',
      name: 'A',
      text: 'Leather Armor, 2 Daggers, Shortsword, Shortbow, 20 Arrows, Quiver, Thieves’ Tools, Burglar’s Pack, 8 GP',
    },
    { id: 'b', name: 'B', text: '100 GP' },
  ],
};

// A feature's own level hides its choices until then, so their counts start at 1.
export const rogue: ClassDef = {
  id: 'rogue',
  name: 'Rogue',
  edition: '5.5e',
  source: 'srd',
  hitDie: 8,
  fixedHp: 5,
  saves: ['dex', 'int'],
  weapons: ['Simple weapons', 'Martial weapons that have the Finesse or Light property'],
  armor: ['light'],
  shields: false,
  tools: ['Thieves’ Tools'],
  suggestedScores: { str: 12, dex: 15, con: 13, int: 14, wis: 10, cha: 8 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'expertise',
      name: 'Expertise',
      level: 1,
      text: [
        'You gain Expertise in two of your skill proficiencies of your choice. Sleight of Hand and Stealth are recommended if you have proficiency in them.',
        'At Rogue level 6, you gain Expertise in two more of your skill proficiencies of your choice.',
      ].join('\n'),
      choices: [{ id: 'expertise', label: 'Expertise', count: { 1: 2, 6: 4 }, kind: 'expertise', options: [] }],
    },
    {
      id: 'sneak-attack',
      name: 'Sneak Attack',
      level: 1,
      text: [
        'You know how to strike subtly and exploit a foe’s distraction. Once per turn, you can deal an extra 1d6 damage to one creature you hit with an attack roll if you have Advantage on the roll and the attack uses a Finesse or a Ranged weapon. The extra damage’s type is the same as the weapon’s type.',
        'You don’t need Advantage on the attack roll if at least one of your allies is within 5 feet of the target, the ally doesn’t have the Incapacitated condition, and you don’t have Disadvantage on the attack roll.',
        'The extra damage increases as you gain Rogue levels, as shown in the Sneak Attack column of the Rogue Features table.',
      ].join('\n'),
      column: {
        name: 'Extra damage',
        values: {
          1: '1d6', 3: '2d6', 5: '3d6', 7: '4d6', 9: '5d6', 11: '6d6', 13: '7d6', 15: '8d6', 17: '9d6', 19: '10d6',
        },
      },
    },
    {
      id: 'thieves-cant',
      name: 'Thieves’ Cant',
      level: 1,
      text: 'You picked up various languages in the communities where you plied your roguish talents. You know Thieves’ Cant and one other language of your choice, which you choose from the language tables in “Character Creation.”',
      effects: [{ kind: 'training', training: { languages: ['Thieves’ Cant'] } }],
      choices: [
        {
          id: 'language',
          label: 'Thieves’ Cant: other language',
          count: { 1: 1 },
          kind: 'language',
          // Thieves' Cant is granted above, so it isn't listed.
          options: [...languageChoice.options, ...rareLanguages.filter((o) => o.id !== 'thieves-cant')],
        },
      ],
    },
    {
      id: 'weapon-mastery',
      name: 'Weapon Mastery',
      level: 1,
      text: [
        'Your training with weapons allows you to use the mastery properties of two kinds of weapons of your choice with which you have proficiency, such as Daggers and Shortbows.',
        'Whenever you finish a Long Rest, you can change the kinds of weapons you chose. For example, you could switch to using the mastery properties of Scimitars and Shortswords.',
      ].join('\n'),
      choices: [
        {
          id: 'weapon-mastery',
          label: 'Weapon Mastery',
          count: { 1: 2 },
          kind: 'plain',
          options: weaponOptions((w) => w.category === 'simple' || w.finesse || w.light),
        },
      ],
    },
    {
      id: 'cunning-action',
      name: 'Cunning Action',
      level: 2,
      text: 'Your quick thinking and agility allow you to move and act quickly. On your turn, you can take one of the following actions as a Bonus Action: Dash, Disengage, or Hide.',
    },
    {
      id: 'rogue-subclass',
      name: 'Rogue Subclass',
      level: 3,
      text: 'You gain a Rogue subclass of your choice. The Thief subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Rogue levels. For the rest of your career, you gain each of your subclass’s features that are of your Rogue level or lower.',
      choices: [
        { id: 'subclass', label: 'Rogue subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    {
      id: 'steady-aim',
      name: 'Steady Aim',
      level: 3,
      text: 'As a Bonus Action, you give yourself Advantage on your next attack roll on the current turn. You can use this feature only if you haven’t moved during this turn, and after you use it, your Speed is 0 until the end of the current turn.',
    },
    improvement('Rogue', '8, 10, 12, and 16'),
    {
      id: 'cunning-strike',
      name: 'Cunning Strike',
      level: 5,
      text: [
        'You’ve developed cunning ways to use your Sneak Attack. When you deal Sneak Attack damage, you can add one of the following Cunning Strike effects. Each effect has a die cost, which is the number of Sneak Attack damage dice you must forgo to add the effect. You remove the die before rolling, and the effect occurs immediately after the attack’s damage is dealt. For example, if you add the Poison effect, remove 1d6 from the Sneak Attack’s damage before rolling.',
        'If a Cunning Strike effect requires a saving throw, the DC equals 8 plus your Dexterity modifier and Proficiency Bonus.',
        'Poison (Cost: 1d6). You add a toxin to your strike, forcing the target to make a Constitution saving throw. On a failed save, the target has the Poisoned condition for 1 minute. At the end of each of its turns, the Poisoned target repeats the save, ending the effect on itself on a success.',
        'To use this effect, you must have a Poisoner’s Kit on your person.',
        'Trip (Cost: 1d6). If the target is Large or smaller, it must succeed on a Dexterity saving throw or have the Prone condition.',
        'Withdraw (Cost: 1d6). Immediately after the attack, you move up to half your Speed without provoking Opportunity Attacks.',
      ].join('\n'),
    },
    {
      id: 'uncanny-dodge',
      name: 'Uncanny Dodge',
      level: 5,
      text: 'When an attacker that you can see hits you with an attack roll, you can take a Reaction to halve the attack’s damage against you (round down).',
    },
    {
      id: 'evasion',
      name: 'Evasion',
      level: 7,
      text: 'You can nimbly dodge out of the way of certain dangers. When you’re subjected to an effect that allows you to make a Dexterity saving throw to take only half damage, you instead take no damage if you succeed on the saving throw and only half damage if you fail. You can’t use this feature if you have the Incapacitated condition.',
    },
    {
      id: 'reliable-talent',
      name: 'Reliable Talent',
      level: 7,
      text: 'Whenever you make an ability check that uses one of your skill or tool proficiencies, you can treat a d20 roll of 9 or lower as a 10.',
    },
    laterImprovement(8),
    laterImprovement(10),
    {
      id: 'improved-cunning-strike',
      name: 'Improved Cunning Strike',
      level: 11,
      text: 'You can use up to two Cunning Strike effects when you deal Sneak Attack damage, paying the die cost for each effect.',
    },
    laterImprovement(12),
    {
      id: 'devious-strikes',
      name: 'Devious Strikes',
      level: 14,
      text: [
        'You’ve practiced new ways to use your Sneak Attack deviously. The following effects are now among your Cunning Strike options.',
        'Daze (Cost: 2d6). The target must succeed on a Constitution saving throw, or on its next turn, it can do only one of the following: move or take an action or a Bonus Action.',
        'Knock Out (Cost: 6d6). The target must succeed on a Constitution saving throw, or it has the Unconscious condition for 1 minute or until it takes any damage. The Unconscious target repeats the save at the end of each of its turns, ending the effect on itself on a success.',
        'Obscure (Cost: 3d6). The target must succeed on a Dexterity saving throw, or it has the Blinded condition until the end of its next turn.',
      ].join('\n'),
    },
    {
      id: 'slippery-mind',
      name: 'Slippery Mind',
      level: 15,
      text: 'Your cunning mind is exceptionally difficult to control. You gain proficiency in Wisdom and Charisma saving throws.',
      effects: [{ kind: 'training', training: { saves: ['wis', 'cha'] } }],
    },
    laterImprovement(16),
    {
      id: 'elusive',
      name: 'Elusive',
      level: 18,
      text: 'You’re so evasive that attackers rarely gain the upper hand against you. No attack roll can have Advantage against you unless you have the Incapacitated condition.',
    },
    epicBoon('Rogue', 'Boon of the Night Spirit'),
    {
      id: 'stroke-of-luck',
      name: 'Stroke of Luck',
      level: 20,
      text: [
        'You have a marvelous knack for succeeding when you need to. If you fail a D20 Test, you can turn the roll into a 20.',
        'Once you use this feature, you can’t use it again until you finish a Short or Long Rest.',
      ].join('\n'),
      tracker: { id: 'stroke-of-luck', name: 'Stroke of Luck', max: { 1: 1 }, shortRest: 'all', longRest: 'all' },
    },
  ],
};

export const thief: Subclass = {
  id: 'thief',
  name: 'Thief',
  classId: 'rogue',
  edition: '5.5e',
  source: 'srd',
  description: 'Hunt for Treasure as a Classic Adventurer\nA mix of burglar, treasure hunter, and explorer, you are the epitome of an adventurer. In addition to improving your agility and stealth, you gain abilities useful for delving into ruins and getting maximum benefit from the magic items you find there.',
  choices: [],
  features: [
    {
      id: 'fast-hands',
      name: 'Fast Hands',
      level: 3,
      text: [
        'As a Bonus Action, you can do one of the following.',
        'Sleight of Hand. Make a Dexterity (Sleight of Hand) check to pick a lock or disarm a trap with Thieves’ Tools or to pick a pocket.',
        'Use an Object. Take the Utilize action, or take the Magic action to use a magic item that requires that action.',
      ].join('\n'),
    },
    {
      id: 'second-story-work',
      name: 'Second-Story Work',
      level: 3,
      text: [
        'You’ve trained to get into especially hard-to-reach places, granting you these benefits.',
        'Climber. You gain a Climb Speed equal to your Speed.',
        'Jumper. You can determine your jump distance using your Dexterity rather than your Strength.',
      ].join('\n'),
    },
    {
      id: 'supreme-sneak',
      name: 'Supreme Sneak',
      level: 9,
      text: [
        'You gain the following Cunning Strike option.',
        'Stealth Attack (Cost: 1d6). If you have the Hide action’s Invisible condition, this attack doesn’t end that condition on you if you end the turn behind Three-Quarters Cover or Total Cover.',
      ].join('\n'),
    },
    {
      id: 'use-magic-device',
      name: 'Use Magic Device',
      level: 13,
      text: [
        'You’ve learned how to maximize use of magic items, granting you the following benefits.',
        'Attunement. You can attune to up to four magic items at once.',
        'Charges. Whenever you use a magic item property that expends charges, roll 1d6. On a roll of 6, you use the property without expending the charges.',
        'Scrolls. You can use any Spell Scroll, using Intelligence as your spellcasting ability for the spell. If the spell is a cantrip or a level 1 spell, you can cast it reliably. If the scroll contains a higher-level spell, you must first succeed on an Intelligence (Arcana) check (DC 10 plus the spell’s level). On a successful check, you cast the spell from the scroll. On a failed check, the scroll disintegrates.',
      ].join('\n'),
    },
    {
      id: 'thiefs-reflexes',
      name: 'Thief’s Reflexes',
      level: 17,
      text: 'You are adept at laying ambushes and quickly escaping danger. You can take two turns during the first round of any combat. You take your first turn at your normal Initiative and your second turn at your Initiative minus 10.',
    },
  ],
};
