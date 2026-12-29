import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { FULL_PREPARED, FULL_SLOTS } from '../shared/slots';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Cleric skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions('history', 'insight', 'medicine', 'persuasion', 'religion'),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Cleric starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    { id: 'a', name: 'A', text: 'Chain Shirt, Shield, Mace, Holy Symbol, Priest’s Pack, 7 GP' },
    { id: 'b', name: 'B', text: '110 GP' },
  ],
};

// A feature's own level hides its choices and tracker until then, so their counts start at 1.
export const cleric: ClassDef = {
  id: 'cleric',
  name: 'Cleric',
  edition: '5.5e',
  source: 'srd',
  hitDie: 8,
  fixedHp: 5,
  saves: ['wis', 'cha'],
  weapons: ['Simple weapons'],
  armor: ['light', 'medium'],
  shields: true,
  tools: [],
  suggestedScores: { str: 14, dex: 8, con: 13, int: 10, wis: 15, cha: 12 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'spellcasting',
      name: 'Spellcasting',
      level: 1,
      text: [
        'You have learned to cast spells through prayer and meditation. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Cleric spells, which appear on the Cleric spell list later in the class’s description.',
        'Cantrips. You know three cantrips of your choice from the Cleric spell list. Guidance, Sacred Flame, and Thaumaturgy are recommended.',
        'Whenever you gain a Cleric level, you can replace one of your cantrips with another cantrip of your choice from the Cleric spell list.',
        'When you reach Cleric levels 4 and 10, you learn another cantrip of your choice from the Cleric spell list, as shown in the Cantrips column of the Cleric Features table.',
        'Spell Slots. The Cleric Features table shows how many spell slots you have to cast your level 1+ spells. You regain all expended slots when you finish a Long Rest.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To start, choose four level 1 spells from the Cleric spell list. Bless, Cure Wounds, Guiding Bolt, and Shield of Faith are recommended.',
        'The number of spells on your list increases as you gain Cleric levels, as shown in the Prepared Spells column of the Cleric Features table. Whenever that number increases, choose additional spells from the Cleric spell list until the number of spells on your list matches the number on the table. The chosen spells must be of a level for which you have spell slots. For example, if you’re a level 3 Cleric, your list of prepared spells can include six spells of levels 1 and 2 in any combination.',
        'If another Cleric feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Cleric spells for you.',
        'Changing Your Prepared Spells. Whenever you finish a Long Rest, you can change your list of prepared spells, replacing any of the spells there with other Cleric spells for which you have spell slots.',
        'Spellcasting Ability. Wisdom is your spellcasting ability for your Cleric spells.',
        'Spellcasting Focus. You can use a Holy Symbol as a Spellcasting Focus for your Cleric spells.',
      ].join('\n'),
      spellcasting: { ability: 'wis', slots: FULL_SLOTS, restore: 'long' },
      choices: [
        {
          id: 'cantrips',
          label: 'Cleric cantrips',
          count: { 1: 3, 4: 4, 10: 5 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['cleric'] }, min: 0, max: 0 },
        },
        {
          id: 'prepared',
          label: 'Prepared Cleric spells',
          count: FULL_PREPARED,
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['cleric'] }, min: 1, max: 'slots' },
        },
      ],
    },
    {
      id: 'divine-order',
      name: 'Divine Order',
      level: 1,
      text: 'You have dedicated yourself to one of the following sacred roles of your choice.',
      choices: [
        {
          id: 'divine-order',
          label: 'Divine Order',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'protector',
              name: 'Protector',
              text: 'Trained for battle, you gain proficiency with Martial weapons and training with Heavy armor.',
              effects: [{ kind: 'training', training: { weapons: ['Martial weapons'], armor: ['heavy'] } }],
            },
            {
              id: 'thaumaturge',
              name: 'Thaumaturge',
              text: 'You know one extra cantrip from the Cleric spell list. In addition, your mystical connection to the divine gives you a bonus to your Intelligence (Arcana or Religion) checks. The bonus equals your Wisdom modifier (minimum of +1).',
              effects: [{ kind: 'skillBonus', skills: ['arcana', 'religion'], value: { ability: 'wis', min: 1 } }],
              choices: [
                {
                  id: 'cantrip',
                  label: 'Thaumaturge cantrip',
                  count: { 1: 1 },
                  kind: 'spell',
                  options: [],
                  spells: { lists: { 1: ['cleric'] }, min: 0, max: 0 },
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'channel-divinity',
      name: 'Channel Divinity',
      level: 2,
      text: [
        'You can channel divine energy directly from the Outer Planes to fuel magical effects. You start with two such effects: Divine Spark and Turn Undead, each of which is described below. Each time you use this class’s Channel Divinity, choose which Channel Divinity effect from this class to create. You gain additional effect options at higher Cleric levels.',
        'You can use this class’s Channel Divinity twice. You regain one of its expended uses when you finish a Short Rest, and you regain all expended uses when you finish a Long Rest. You gain additional uses when you reach certain Cleric levels, as shown in the Channel Divinity column of the Cleric Features table.',
        'If a Channel Divinity effect requires a saving throw, the DC equals the spell save DC from this class’s Spellcasting feature.',
        'Divine Spark. As a Magic action, you point your Holy Symbol at another creature you can see within 30 feet of yourself and focus divine energy at it. Roll 1d8 and add your Wisdom modifier. You either restore Hit Points to the creature equal to that total or force the creature to make a Constitution saving throw. On a failed save, the creature takes Necrotic or Radiant damage (your choice) equal to that total. On a successful save, the creature takes half as much damage (round down).',
        'You roll an additional d8 when you reach Cleric levels 7 (2d8), 13 (3d8), and 18 (4d8).',
        'Turn Undead. As a Magic action, you present your Holy Symbol and censure Undead creatures. Each Undead of your choice within 30 feet of you must make a Wisdom saving throw. If the creature fails its save, it has the Frightened and Incapacitated conditions for 1 minute. For that duration, it tries to move as far from you as it can on its turns. This effect ends early on the creature if it takes any damage, if you have the Incapacitated condition, or if you die.',
      ].join('\n'),
      column: { name: 'Divine Spark', values: { 1: '1d8', 7: '2d8', 13: '3d8', 18: '4d8' } },
      tracker: {
        id: 'channel-divinity', name: 'Channel Divinity', max: { 1: 2, 6: 3, 18: 4 }, shortRest: 1, longRest: 'all',
      },
    },
    {
      id: 'cleric-subclass',
      name: 'Cleric Subclass',
      level: 3,
      text: 'You gain a Cleric subclass of your choice. The Life Domain subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Cleric levels. For the rest of your career, you gain each of your subclass’s features that are of your Cleric level or lower.',
      choices: [
        { id: 'subclass', label: 'Cleric subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Cleric', '8, 12, and 16'),
    {
      id: 'sear-undead',
      name: 'Sear Undead',
      level: 5,
      text: 'Whenever you use Turn Undead, you can roll a number of d8s equal to your Wisdom modifier (minimum of 1d8) and add the rolls together. Each Undead that fails its saving throw against that use of Turn Undead takes Radiant damage equal to the roll’s total. This damage doesn’t end the turn effect.',
    },
    {
      id: 'blessed-strikes',
      name: 'Blessed Strikes',
      level: 7,
      text: 'Divine power infuses you in battle. You gain one of the following options of your choice (if you get either option from a Cleric subclass in an older book, use only the option you choose for this feature).',
      choices: [
        {
          id: 'blessed-strikes',
          label: 'Blessed Strikes',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'divine-strike',
              name: 'Divine Strike',
              text: 'Once on each of your turns when you hit a creature with an attack roll using a weapon, you can cause the target to take an extra 1d8 Necrotic or Radiant damage (your choice).',
            },
            {
              id: 'potent-spellcasting',
              name: 'Potent Spellcasting',
              text: 'Add your Wisdom modifier to the damage you deal with any Cleric cantrip.',
            },
          ],
        },
      ],
    },
    laterImprovement(8),
    {
      id: 'divine-intervention',
      name: 'Divine Intervention',
      level: 10,
      text: 'You can call on your deity or pantheon to intervene on your behalf. As a Magic action, choose any Cleric spell of level 5 or lower that doesn’t require a Reaction to cast. As part of the same action, you cast that spell without expending a spell slot or needing Material components. You can’t use this feature again until you finish a Long Rest.',
      tracker: { id: 'divine-intervention', name: 'Divine Intervention', max: 1, shortRest: 0, longRest: 'all' },
    },
    laterImprovement(12),
    {
      id: 'improved-blessed-strikes',
      name: 'Improved Blessed Strikes',
      level: 14,
      text: [
        'The option you chose for Blessed Strikes grows more powerful.',
        'Divine Strike. The extra damage of your Divine Strike increases to 2d8.',
        'Potent Spellcasting. When you cast a Cleric cantrip and deal damage to a creature with it, you can give vitality to yourself or another creature within 60 feet of yourself, granting a number of Temporary Hit Points equal to twice your Wisdom modifier.',
      ].join('\n'),
    },
    laterImprovement(16),
    epicBoon('Cleric', 'Boon of Fate', { spellcasting: true }),
    {
      id: 'greater-divine-intervention',
      name: 'Greater Divine Intervention',
      level: 20,
      text: 'You can call on even more powerful divine intervention. When you use your Divine Intervention feature, you can choose Wish when you select a spell. If you do so, you can’t use Divine Intervention again until you finish 2d4 Long Rests.',
      spellsToRead: ['wish'],
      // He sets it to the 2d4 he rolls after Wish, and each Long Rest takes one off.
      tracker: {
        id: 'greater-divine-intervention', name: 'Long Rests left after Wish', mode: 'counter', max: 8, shortRest: 0, longRest: 1,
        note: "Divine Intervention isn't back until this is 0.",
      },
    },
  ],
};

export const life: Subclass = {
  id: 'life',
  name: 'Life Domain',
  classId: 'cleric',
  edition: '5.5e',
  source: 'srd',
  description: [
    'Soothe the Hurts of the World',
    'The Life Domain focuses on the positive energy that helps sustain all life in the multiverse. Clerics who tap into this domain are masters of healing, using that life force to cure many hurts.',
    'Existence itself relies on the positive energy associated with this domain, so a Cleric of almost any religious tradition might choose it. This domain is particularly associated with agricultural deities, gods of healing or endurance, and gods of home and community. Religious orders of healing also seek the magic of this domain.',
  ].join('\n'),
  choices: [],
  features: [
    {
      id: 'disciple-of-life',
      name: 'Disciple of Life',
      level: 3,
      text: 'When a spell you cast with a spell slot restores Hit Points to a creature, that creature regains additional Hit Points on the turn you cast the spell. The additional Hit Points equal 2 plus the spell slot’s level.',
    },
    {
      id: 'life-domain-spells',
      name: 'Life Domain Spells',
      level: 3,
      text: [
        'Your connection to this divine domain ensures you always have certain spells ready. When you reach a Cleric level specified in the Life Domain Spells table, you thereafter always have the listed spells prepared.',
        'Level 3: Aid, Bless, Cure Wounds, Lesser Restoration',
        'Level 5: Mass Healing Word, Revivify',
        'Level 7: Aura of Life, Death Ward',
        'Level 9: Greater Restoration, Mass Cure Wounds',
      ].join('\n'),
      effects: [
        {
          kind: 'spells',
          spells: {
            3: ['aid', 'bless', 'cure-wounds', 'lesser-restoration'],
            5: ['mass-healing-word', 'revivify'],
            7: ['aura-of-life', 'death-ward'],
            9: ['greater-restoration', 'mass-cure-wounds'],
          },
        },
      ],
    },
    {
      id: 'preserve-life',
      name: 'Preserve Life',
      level: 3,
      text: 'As a Magic action, you present your Holy Symbol and expend a use of your Channel Divinity to evoke healing energy that can restore a number of Hit Points equal to five times your Cleric level. Choose Bloodied creatures within 30 feet of yourself (which can include you), and divide those Hit Points among them. This feature can restore a creature to no more than half its Hit Point maximum.',
    },
    {
      id: 'blessed-healer',
      name: 'Blessed Healer',
      level: 6,
      text: 'The healing spells you cast on others heal you as well. Immediately after you cast a spell with a spell slot that restores Hit Points to one or more creatures other than yourself, you regain Hit Points equal to 2 plus the spell slot’s level.',
    },
    {
      id: 'supreme-healing',
      name: 'Supreme Healing',
      level: 17,
      text: 'When you would normally roll one or more dice to restore Hit Points to a creature with a spell or Channel Divinity, don’t roll those dice for the healing; instead use the highest number possible for each die. For example, instead of restoring 2d6 Hit Points to a creature with a spell, you restore 12.',
    },
  ],
};
