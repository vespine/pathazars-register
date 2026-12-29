import type { ByLevel, Choice, ClassDef, SpellFilter, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { FULL_PREPARED, FULL_SLOTS } from '../shared/slots';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Wizard skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions('arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Wizard starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    { id: 'a', name: 'A', text: '2 Daggers, Arcane Focus (Quarterstaff), Robe, Spellbook, Scholar’s Pack, 5 GP' },
    { id: 'b', name: 'B', text: '55 GP' },
  ],
};

/** As a Bard's up to level 13. */
const PREPARED: ByLevel = { ...FULL_PREPARED, 14: 18, 15: 19, 16: 21, 17: 22, 18: 23, 19: 24, 20: 25 };

/** 6 at level 1, and 2 more with each level. */
const IN_BOOK: ByLevel = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i + 1, 6 + 2 * i]));

/** The Wizard spells that he has slots for. */
const WITHIN_REACH: SpellFilter = { lists: { 1: ['wizard'] }, min: 1, max: 'slots' };

const mastery = (level: number): Choice => ({
  id: `spell-mastery-${level}`,
  label: `Spell Mastery: level ${level} spell`,
  count: { 1: 1 },
  kind: 'spell',
  options: [],
  spells: { lists: { 1: ['wizard'] }, min: level, max: level, time: 'Action', among: 'book' },
  always: true,
  free: 'atWill',
});

// A feature's own level hides its choices and tracker until then, so their counts start at 1.
export const wizard: ClassDef = {
  id: 'wizard',
  name: 'Wizard',
  edition: '5.5e',
  source: 'srd',
  hitDie: 6,
  fixedHp: 4,
  saves: ['int', 'wis'],
  weapons: ['Simple weapons'],
  armor: [],
  shields: false,
  tools: [],
  suggestedScores: { str: 8, dex: 12, con: 13, int: 15, wis: 14, cha: 10 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'spellcasting',
      name: 'Spellcasting',
      level: 1,
      text: [
        'As a student of arcane magic, you have learned to cast spells. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Wizard spells, which appear in the Wizard spell list later in the class’s description.',
        'Cantrips. You know three Wizard cantrips of your choice. Light, Mage Hand, and Ray of Frost are recommended. Whenever you finish a Long Rest, you can replace one of your cantrips from this feature with another Wizard cantrip of your choice.',
        'When you reach Wizard levels 4 and 10, you learn another Wizard cantrip of your choice, as shown in the Cantrips column of the Wizard Features table.',
        'Spellbook. Your wizardly apprenticeship culminated in the creation of a unique book: your spellbook. It is a Tiny object that weighs 3 pounds, contains 100 pages, and can be read only by you or someone casting Identify. You determine the book’s appearance and materials, such as a gilt-edged tome or a collection of vellum bound with twine.',
        'The book contains the level 1+ spells you know. It starts with six level 1 Wizard spells of your choice. Detect Magic, Feather Fall, Mage Armor, Magic Missile, Sleep, and Thunderwave are recommended.',
        'Whenever you gain a Wizard level after 1, add two Wizard spells of your choice to your spellbook. Each of these spells must be of a level for which you have spell slots, as shown in the Wizard Features table. The spells are the culmination of arcane research you do regularly.',
        'Spell Slots. The Wizard Features table shows how many spell slots you have to cast your level 1+ spells. You regain all expended slots when you finish a Long Rest.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To do so, choose four spells from your spellbook. The chosen spells must be of a level for which you have spell slots.',
        'The number of spells on your list increases as you gain Wizard levels, as shown in the Prepared Spells column of the Wizard Features table. Whenever that number increases, choose additional Wizard spells until the number of spells on your list matches the number in the table. The chosen spells must be of a level for which you have spell slots. For example, if you’re a level 3 Wizard, your list of prepared spells can include six spells of levels 1 and 2 in any combination, chosen from your spellbook.',
        'If another Wizard feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Wizard spells for you.',
        'Changing Your Prepared Spells. Whenever you finish a Long Rest, you can change your list of prepared spells, replacing any of the spells there with spells from your spellbook.',
        'Spellcasting Ability. Intelligence is your spellcasting ability for your Wizard spells.',
        'Spellcasting Focus. You can use an Arcane Focus or your spellbook as a Spellcasting Focus for your Wizard spells.',
        // A box beside the class's features, on the spells he copies.
        'Expanding and Replacing a Spellbook. The spells you add to your spellbook as you gain levels reflect your ongoing magical research, but you might find other spells during your adventures that you can add to the book. You could discover a Wizard spell on a Spell Scroll, for example, and then copy it into your spellbook.',
        'Copying a Spell into the Book. When you find a level 1+ Wizard spell, you can copy it into your spellbook if it’s of a level you can prepare and if you have time to copy it. For each level of the spell, the transcription takes 2 hours and costs 50 GP. Afterward you can prepare the spell like the other spells in your spellbook.',
        'Copying the Book. You can copy a spell from your spellbook into another book. This is like copying a new spell into your spellbook but faster, since you already know how to cast the spell. You need spend only 1 hour and 10 GP for each level of the copied spell.',
        'If you lose your spellbook, you can use the same procedure to transcribe the Wizard spells that you have prepared into a new spellbook. Filling out the remainder of the new book requires you to find new spells to do so. For this reason, many wizards keep a backup spellbook.',
      ].join('\n'),
      spellcasting: { ability: 'int', slots: FULL_SLOTS, restore: 'long' },
      choices: [
        {
          id: 'cantrips',
          label: 'Wizard cantrips',
          count: { 1: 3, 4: 4, 10: 5 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['wizard'] }, min: 0, max: 0 },
        },
        {
          id: 'spellbook',
          label: 'Spells in your spellbook',
          count: IN_BOOK,
          kind: 'spell',
          options: [],
          spells: WITHIN_REACH,
          book: true,
        },
        {
          id: 'prepared',
          label: 'Prepared Wizard spells',
          count: PREPARED,
          kind: 'spell',
          options: [],
          spells: { ...WITHIN_REACH, among: 'book' },
        },
        {
          id: 'copied',
          label: 'Spells copied into your spellbook',
          // The rules set no limit.
          count: { 1: 99 },
          kind: 'spell',
          options: [],
          spells: WITHIN_REACH,
          book: true,
          optional: true,
        },
      ],
    },
    {
      id: 'ritual-adept',
      name: 'Ritual Adept',
      level: 1,
      text: 'You can cast any spell as a Ritual if that spell has the Ritual tag and the spell is in your spellbook. You needn’t have the spell prepared, but you must read from the book to cast a spell in this way.',
      effects: [{ kind: 'ritualsFromBook' }],
    },
    {
      id: 'arcane-recovery',
      name: 'Arcane Recovery',
      level: 1,
      text: [
        'You can regain some of your magical energy by studying your spellbook. When you finish a Short Rest, you can choose expended spell slots to recover. The spell slots can have a combined level equal to no more than half your Wizard level (round up), and none of the slots can be level 6 or higher. For example, if you’re a level 4 Wizard, you can recover up to two levels’ worth of spell slots, regaining either one level 2 spell slot or two level 1 spell slots.',
        'Once you use this feature, you can’t do so again until you finish a Long Rest.',
      ].join('\n'),
      // Half the level, rounded up.
      column: {
        name: 'Slot levels to recover',
        values: { 1: '1', 3: '2', 5: '3', 7: '4', 9: '5', 11: '6', 13: '7', 15: '8', 17: '9', 19: '10' },
      },
      tracker: {
        id: 'arcane-recovery', name: 'Arcane Recovery', max: 1, shortRest: 0, longRest: 'all',
        note: 'Untick the slots yourself.',
      },
    },
    {
      id: 'scholar',
      name: 'Scholar',
      level: 2,
      text: 'While studying magic, you also specialized in another field of study. Choose one of the following skills in which you have proficiency: Arcana, History, Investigation, Medicine, Nature, or Religion. You have Expertise in the chosen skill.',
      choices: [
        {
          id: 'scholar',
          label: 'Scholar: a skill for Expertise',
          count: { 1: 1 },
          kind: 'expertise',
          options: skillOptions('arcana', 'history', 'investigation', 'medicine', 'nature', 'religion'),
        },
      ],
    },
    {
      id: 'wizard-subclass',
      name: 'Wizard Subclass',
      level: 3,
      text: 'You gain a Wizard subclass of your choice. The Evoker subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Wizard levels. For the rest of your career, you gain each of your subclass’s features that are of your Wizard level or lower.',
      choices: [
        { id: 'subclass', label: 'Wizard subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Wizard', '8, 12, and 16'),
    {
      id: 'memorize-spell',
      name: 'Memorize Spell',
      level: 5,
      text: 'Whenever you finish a Short Rest, you can study your spellbook and replace one of the level 1+ Wizard spells you have prepared for your Spellcasting feature with another level 1+ spell from the book.',
    },
    laterImprovement(8),
    laterImprovement(12),
    laterImprovement(16),
    {
      id: 'spell-mastery',
      name: 'Spell Mastery',
      level: 18,
      text: [
        'You have achieved such mastery over certain spells that you can cast them at will. Choose a level 1 and a level 2 spell in your spellbook that have a casting time of an action. You always have those spells prepared, and you can cast them at their lowest level without expending a spell slot. To cast either spell at a higher level, you must expend a spell slot.',
        'Whenever you finish a Long Rest, you can study your spellbook and replace one of those spells with an eligible spell of the same level from the book.',
      ].join('\n'),
      choices: [mastery(1), mastery(2)],
    },
    epicBoon('Wizard', 'Boon of Spell Recall', { spellcasting: true }),
    {
      id: 'signature-spells',
      name: 'Signature Spells',
      level: 20,
      text: 'Choose two level 3 spells in your spellbook as your signature spells. You always have these spells prepared, and you can cast each of them once at level 3 without expending a spell slot. When you do so, you can’t cast them in this way again until you finish a Short or Long Rest. To cast either spell at a higher level, you must expend a spell slot.',
      choices: [
        {
          id: 'signature-spells',
          label: 'Signature Spells',
          count: { 1: 2 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['wizard'] }, min: 3, max: 3, among: 'book' },
          always: true,
          free: { uses: 1, shortRest: 'all', longRest: 'all' },
        },
      ],
    },
  ],
};

export const evoker: Subclass = {
  id: 'evoker',
  name: 'Evoker',
  classId: 'wizard',
  edition: '5.5e',
  source: 'srd',
  description: [
    'Create Explosive Elemental Effects',
    'Your studies focus on magic that creates powerful elemental effects such as bitter cold, searing flame, rolling thunder, crackling lightning, and burning acid. Some Evokers find employment in military forces, serving as artillery to blast armies from afar. Others use their power to protect others, while some seek their own gain.',
  ].join('\n'),
  choices: [],
  features: [
    {
      id: 'evocation-savant',
      name: 'Evocation Savant',
      level: 3,
      text: [
        'Choose two Wizard spells from the Evocation school, each of which must be no higher than level 2, and add them to your spellbook for free.',
        'In addition, whenever you gain access to a new level of spell slots in this class, you can add one Wizard spell from the Evocation school to your spellbook for free. The chosen spell must be of a level for which you have spell slots.',
      ].join('\n'),
      choices: [
        {
          id: 'evocation-savant',
          label: 'Evocation spells for your spellbook',
          // One more at each level that brings a new level of slots.
          count: { 1: 2, 5: 3, 7: 4, 9: 5, 11: 6, 13: 7, 15: 8, 17: 9 },
          kind: 'spell',
          options: [],
          spells: { ...WITHIN_REACH, schools: ['evocation'] },
          book: true,
        },
      ],
    },
    {
      id: 'potent-cantrip',
      name: 'Potent Cantrip',
      level: 3,
      text: 'Your damaging cantrips affect even creatures that avoid the brunt of the effect. When you cast a cantrip at a creature and you miss with the attack roll or the target succeeds on a saving throw against the cantrip, the target takes half the cantrip’s damage (if any) but suffers no additional effect from the cantrip.',
    },
    {
      id: 'sculpt-spells',
      name: 'Sculpt Spells',
      level: 6,
      text: 'You can create pockets of relative safety within the effects of your evocations. When you cast an Evocation spell that affects other creatures that you can see, you can choose a number of them equal to 1 plus the spell’s level. The chosen creatures automatically succeed on their saving throws against the spell, and they take no damage if they would normally take half damage on a successful save.',
    },
    {
      id: 'empowered-evocation',
      name: 'Empowered Evocation',
      level: 10,
      text: 'Whenever you cast a Wizard spell from the Evocation school, you can add your Intelligence modifier to one damage roll of that spell.',
    },
    {
      id: 'overchannel',
      name: 'Overchannel',
      level: 14,
      text: [
        'You can increase the power of your spells. When you cast a Wizard spell with a spell slot of levels 1–5 that deals damage, you can deal maximum damage with that spell on the turn you cast it.',
        'The first time you do so, you suffer no adverse effect. If you use this feature again before you finish a Long Rest, you take 2d12 Necrotic damage for each level of the spell slot immediately after you cast it. This damage ignores Resistance and Immunity.',
        'Each time you use this feature again before finishing a Long Rest, the Necrotic damage per spell level increases by 1d12.',
      ].join('\n'),
      // A counter, as each use after the first hurts more.
      tracker: { id: 'overchannel', name: 'Overchannel: times used', mode: 'counter', max: null, shortRest: 0, longRest: 'all' },
    },
  ],
};
