import type { Choice, ClassDef, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { FULL_PREPARED, FULL_SLOTS } from '../shared/slots';
import { musicalInstruments } from '../shared/tools';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Bard skills',
  count: { 1: 3 },
  kind: 'skill',
  options: skillOptions(),
};

const toolChoice: Choice = {
  id: 'tools',
  label: 'Musical Instruments',
  count: { 1: 3 },
  kind: 'tool',
  options: musicalInstruments,
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Bard starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    {
      id: 'a',
      name: 'A',
      text: 'Leather Armor, 2 Daggers, Musical Instrument of your choice, Entertainer’s Pack, 19 GP',
    },
    { id: 'b', name: 'B', text: '90 GP' },
  ],
};

// A feature's own level hides its choices until then, so their counts start at 1.
export const bard: ClassDef = {
  id: 'bard',
  name: 'Bard',
  edition: '5.5e',
  source: 'srd',
  hitDie: 8,
  fixedHp: 5,
  saves: ['dex', 'cha'],
  weapons: ['Simple weapons'],
  armor: ['light'],
  shields: false,
  tools: [],
  suggestedScores: { str: 8, dex: 14, con: 12, int: 13, wis: 10, cha: 15 },
  choices: [skillChoice, toolChoice, equipmentChoice],
  features: [
    {
      id: 'bardic-inspiration',
      name: 'Bardic Inspiration',
      level: 1,
      text: [
        'You can supernaturally inspire others through words, music, or dance. This inspiration is represented by your Bardic Inspiration die, which is a d6.',
        'Using Bardic Inspiration. As a Bonus Action, you can inspire another creature within 60 feet of yourself who can see or hear you. That creature gains one of your Bardic Inspiration dice. A creature can have only one Bardic Inspiration die at a time.',
        'Once within the next hour when the creature fails a D20 Test, the creature can roll the Bardic Inspiration die and add the number rolled to the d20, potentially turning the failure into a success. A Bardic Inspiration die is expended when it’s rolled.',
        'Number of Uses. You can confer a Bardic Inspiration die a number of times equal to your Charisma modifier (minimum of once), and you regain all expended uses when you finish a Long Rest.',
        'At Higher Levels. Your Bardic Inspiration die changes when you reach certain Bard levels, as shown in the Bardic Die column of the Bard Features table. The die becomes a d8 at level 5, a d10 at level 10, and a d12 at level 15.',
      ].join('\n'),
      column: { name: 'Bardic Die', values: { 1: 'D6', 5: 'D8', 10: 'D10', 15: 'D12' } },
      tracker: {
        id: 'bardic-inspiration',
        name: 'Bardic Inspiration',
        max: { ability: 'cha', min: 1 },
        // Font of Inspiration, at level 5, adds the Short Rest.
        shortRest: { byLevel: { 5: 'all' } },
        longRest: 'all',
      },
    },
    {
      id: 'spellcasting',
      name: 'Spellcasting',
      level: 1,
      text: [
        'You have learned to cast spells through your bardic arts. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Bard spells, which appear in the Bard spell list later in the class’s description.',
        'Cantrips. You know two cantrips of your choice from the Bard spell list. Dancing Lights and Vicious Mockery are recommended.',
        'Whenever you gain a Bard level, you can replace one of your cantrips with another cantrip of your choice from the Bard spell list.',
        'When you reach Bard levels 4 and 10, you learn another cantrip of your choice from the Bard spell list, as shown in the Cantrips column of the Bard Features table.',
        'Spell Slots. The Bard Features table shows how many spell slots you have to cast your level 1+ spells. You regain all expended slots when you finish a Long Rest.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To start, choose four level 1 spells from the Bard spell list. Charm Person, Color Spray, Dissonant Whispers, and Healing Word are recommended.',
        'The number of spells on your list increases as you gain Bard levels, as shown in the Prepared Spells column of the Bard Features table. Whenever that number increases, choose additional spells from the Bard spell list until the number of spells on your list matches the number on the table. The chosen spells must be of a level for which you have spell slots. For example, if you’re a level 3 Bard, your list of prepared spells can include six spells of levels 1 and 2 in any combination.',
        'If another Bard feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Bard spells for you.',
        'Changing Your Prepared Spells. Whenever you gain a Bard level, you can replace one spell on your list with another Bard spell for which you have spell slots.',
        'Spellcasting Ability. Charisma is your spellcasting ability for your Bard spells.',
        'Spellcasting Focus. You can use a Musical Instrument as a Spellcasting Focus for your Bard spells.',
      ].join('\n'),
      spellcasting: { ability: 'cha', slots: FULL_SLOTS, restore: 'long' },
      choices: [
        {
          id: 'cantrips',
          label: 'Bard cantrips',
          count: { 1: 2, 4: 3, 10: 4 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['bard'] }, min: 0, max: 0 },
        },
        {
          id: 'prepared',
          label: 'Prepared Bard spells',
          count: FULL_PREPARED,
          kind: 'spell',
          options: [],
          // Magical Secrets, at level 10, adds the other lists.
          spells: { lists: { 1: ['bard'], 10: ['bard', 'cleric', 'druid', 'wizard'] }, min: 1, max: 'slots' },
        },
      ],
    },
    {
      id: 'expertise',
      name: 'Expertise',
      level: 2,
      text: [
        'You gain Expertise (see “Rules Glossary”) in two of your skill proficiencies of your choice. Performance and Persuasion are recommended if you have proficiency in them.',
        'At Bard level 9, you gain Expertise in two more of your skill proficiencies of your choice.',
      ].join('\n'),
      choices: [{ id: 'expertise', label: 'Expertise', count: { 1: 2, 9: 4 }, kind: 'expertise', options: [] }],
    },
    {
      id: 'jack-of-all-trades',
      name: 'Jack of All Trades',
      level: 2,
      text: [
        'You can add half your Proficiency Bonus (round down) to any ability check you make that uses a skill proficiency you lack and that doesn’t otherwise use your Proficiency Bonus.',
        'For example, if you make a Strength (Athletics) check and lack Athletics proficiency, you can add half your Proficiency Bonus to the check.',
      ].join('\n'),
      effects: [{ kind: 'halfProficiency' }],
    },
    {
      id: 'bard-subclass',
      name: 'Bard Subclass',
      level: 3,
      text: 'You gain a Bard subclass of your choice. The College of Lore subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Bard levels. For the rest of your career, you gain each of your subclass’s features that are of your Bard level or lower.',
      choices: [
        { id: 'subclass', label: 'Bard subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Bard', '8, 12, and 16'),
    {
      id: 'font-of-inspiration',
      name: 'Font of Inspiration',
      level: 5,
      text: [
        'You now regain all your expended uses of Bardic Inspiration when you finish a Short or Long Rest.',
        'In addition, you can expend a spell slot (no action required) to regain one expended use of Bardic Inspiration.',
      ].join('\n'),
    },
    {
      id: 'countercharm',
      name: 'Countercharm',
      level: 7,
      text: 'You can use musical notes or words of power to disrupt mind-influencing effects. If you or a creature within 30 feet of you fails a saving throw against an effect that applies the Charmed or Frightened condition, you can take a Reaction to cause the save to be rerolled, and the new roll has Advantage.',
    },
    laterImprovement(8),
    {
      id: 'magical-secrets',
      name: 'Magical Secrets',
      level: 10,
      text: 'You’ve learned secrets from various magical traditions. Whenever you reach a Bard level (including this level) and the Prepared Spells number in the Bard Features table increases, you can choose any of your new prepared spells from the Bard, Cleric, Druid, and Wizard spell lists, and the chosen spells count as Bard spells for you (see a class’s section for its spell list). In addition, whenever you replace a spell prepared for this class, you can replace it with a spell from those lists.',
    },
    laterImprovement(12),
    laterImprovement(16),
    {
      id: 'superior-inspiration',
      name: 'Superior Inspiration',
      level: 18,
      text: 'When you roll Initiative, you regain expended uses of Bardic Inspiration until you have two if you have fewer than that.',
    },
    epicBoon('Bard', 'Boon of Spell Recall', { spellcasting: true }),
    {
      id: 'words-of-creation',
      name: 'Words of Creation',
      level: 20,
      text: 'You have mastered two of the Words of Creation: the words of life and death. You therefore always have the Power Word Heal and Power Word Kill spells prepared. When you cast either spell, you can target a second creature with it if that creature is within 10 feet of the first target.',
      effects: [{ kind: 'spells', spells: { 1: ['power-word-heal', 'power-word-kill'] } }],
    },
  ],
};

export const lore: Subclass = {
  id: 'lore',
  name: 'College of Lore',
  classId: 'bard',
  edition: '5.5e',
  source: 'srd',
  description: 'Plumb the Depths of Magical Knowledge\nBards of the College of Lore collect spells and secrets from diverse sources, such as scholarly tomes, mystical rites, and peasant tales. The college’s members gather in libraries and universities to share their lore with one another. They also meet at festivals or affairs of state, where they can expose corruption, unravel lies, and poke fun at self-important figures of authority.',
  choices: [],
  features: [
    {
      id: 'bonus-proficiencies',
      name: 'Bonus Proficiencies',
      level: 3,
      text: 'You gain proficiency with three skills of your choice.',
      choices: [
        { id: 'bonus-proficiencies', label: 'Bonus Proficiencies', count: { 1: 3 }, kind: 'skill', options: skillOptions() },
      ],
    },
    {
      id: 'cutting-words',
      name: 'Cutting Words',
      level: 3,
      text: 'You learn to use your wit to supernaturally distract, confuse, and otherwise sap the confidence and competence of others. When a creature that you can see within 60 feet of yourself makes a damage roll or succeeds on an ability check or attack roll, you can take a Reaction to expend one use of your Bardic Inspiration; roll your Bardic Inspiration die, and subtract the number rolled from the creature’s roll, reducing the damage or potentially turning the success into a failure.',
    },
    {
      id: 'magical-discoveries',
      name: 'Magical Discoveries',
      level: 6,
      text: [
        'You learn two spells of your choice. These spells can come from the Cleric, Druid, or Wizard spell list or any combination thereof (see a class’s section for its spell list). A spell you choose must be a cantrip or a spell for which you have spell slots, as shown in the Bard Features table.',
        'You always have the chosen spells prepared, and whenever you gain a Bard level, you can replace one of the spells with another spell that meets these requirements.',
      ].join('\n'),
      choices: [
        {
          id: 'magical-discoveries',
          label: 'Magical Discoveries',
          count: { 1: 2 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['cleric', 'druid', 'wizard'] }, min: 0, max: 'slots' },
          always: true,
        },
      ],
    },
    {
      id: 'peerless-skill',
      name: 'Peerless Skill',
      level: 14,
      text: 'When you make an ability check or attack roll and fail, you can expend one use of Bardic Inspiration; roll the Bardic Inspiration die, and add the number rolled to the d20, potentially turning a failure into a success. On a failure, the Bardic Inspiration isn’t expended.',
    },
  ],
};
