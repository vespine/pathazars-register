import type { ByLevel, Choice, ClassDef, Option, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { FULL_PREPARED, FULL_SLOTS } from '../shared/slots';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Sorcerer skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions('arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Sorcerer starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    { id: 'a', name: 'A', text: 'Spear, 2 Daggers, Arcane Focus (crystal), Dungeoneer’s Pack, 28 GP' },
    { id: 'b', name: 'B', text: '50 GP' },
  ],
};

/** As a Bard's from level 3. */
const PREPARED: ByLevel = { ...FULL_PREPARED, 1: 2, 2: 4 };

const metamagic = (id: string, name: string, points: number, ...text: string[]): Option => ({
  id, name, text: [`Cost: ${points} Sorcery Point${points === 1 ? '' : 's'}`, ...text].join('\n'),
});

const metamagicOptions: Option[] = [
  metamagic(
    'careful-spell', 'Careful Spell', 1,
    'When you cast a spell that forces other creatures to make a saving throw, you can protect some of those creatures from the spell’s full force. To do so, spend 1 Sorcery Point and choose a number of those creatures up to your Charisma modifier (minimum of one creature). A chosen creature automatically succeeds on its saving throw against the spell, and it takes no damage if it would normally take half damage on a successful save.',
  ),
  metamagic(
    'distant-spell', 'Distant Spell', 1,
    'When you cast a spell that has a range of at least 5 feet, you can spend 1 Sorcery Point to double the spell’s range. Or when you cast a spell that has a range of Touch, you can spend 1 Sorcery Point to make the spell’s range 30 feet.',
  ),
  metamagic(
    'empowered-spell', 'Empowered Spell', 1,
    'When you roll damage for a spell, you can spend 1 Sorcery Point to reroll a number of the damage dice up to your Charisma modifier (minimum of one), and you must use the new rolls.',
    'You can use Empowered Spell even if you’ve already used a different Metamagic option during the casting of the spell.',
  ),
  metamagic(
    'extended-spell', 'Extended Spell', 1,
    'When you cast a spell that has a duration of 1 minute or longer, you can spend 1 Sorcery Point to double its duration to a maximum duration of 24 hours.',
    'If the affected spell requires Concentration, you have Advantage on any saving throw you make to maintain that Concentration.',
  ),
  metamagic(
    'heightened-spell', 'Heightened Spell', 2,
    'When you cast a spell that forces a creature to make a saving throw, you can spend 2 Sorcery Points to give one target of the spell Disadvantage on saves against the spell.',
  ),
  metamagic(
    'quickened-spell', 'Quickened Spell', 2,
    'When you cast a spell that has a casting time of an action, you can spend 2 Sorcery Points to change the casting time to a Bonus Action for this casting. You can’t modify a spell in this way if you’ve already cast a level 1+ spell on the current turn, nor can you cast a level 1+ spell on this turn after modifying a spell in this way.',
  ),
  metamagic(
    'seeking-spell', 'Seeking Spell', 1,
    'If you make an attack roll for a spell and miss, you can spend 1 Sorcery Point to reroll the d20, and you must use the new roll.',
    'You can use Seeking Spell even if you’ve already used a different Metamagic option during the casting of the spell.',
  ),
  metamagic(
    'subtle-spell', 'Subtle Spell', 1,
    'When you cast a spell, you can spend 1 Sorcery Point to cast it without any Verbal, Somatic, or Material components, except Material components that are consumed by the spell or that have a cost specified in the spell.',
  ),
  metamagic(
    'transmuted-spell', 'Transmuted Spell', 1,
    'When you cast a spell that deals a type of damage from the following list, you can spend 1 Sorcery Point to change that damage type to one of the other listed types: Acid, Cold, Fire, Lightning, Poison, Thunder.',
  ),
  metamagic(
    'twinned-spell', 'Twinned Spell', 1,
    'When you cast a spell, such as Charm Person, that can be cast with a higher-level spell slot to target an additional creature, you can spend 1 Sorcery Point to increase the spell’s effective level by 1.',
  ),
];

// A feature's own level hides its choices and tracker until then, so their counts start at 1.
export const sorcerer: ClassDef = {
  id: 'sorcerer',
  name: 'Sorcerer',
  edition: '5.5e',
  source: 'srd',
  hitDie: 6,
  fixedHp: 4,
  saves: ['con', 'cha'],
  weapons: ['Simple weapons'],
  armor: [],
  shields: false,
  tools: [],
  suggestedScores: { str: 10, dex: 13, con: 14, int: 8, wis: 12, cha: 15 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'spellcasting',
      name: 'Spellcasting',
      level: 1,
      text: [
        'Drawing from your innate magic, you can cast spells. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Sorcerer spells, which appear in the Sorcerer spell list later in the class’s description.',
        'Cantrips. You know four Sorcerer cantrips of your choice. Light, Prestidigitation, Shocking Grasp, and Sorcerous Burst are recommended. Whenever you gain a Sorcerer level, you can replace one of your cantrips from this feature with another Sorcerer cantrip of your choice.',
        'When you reach Sorcerer levels 4 and 10, you learn another Sorcerer cantrip of your choice, as shown in the Cantrips column of the Sorcerer Features table.',
        'Spell Slots. The Sorcerer Features table shows how many spell slots you have to cast your level 1+ spells. You regain all expended slots when you finish a Long Rest.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To start, choose two level 1 Sorcerer spells. Burning Hands and Detect Magic are recommended.',
        'The number of spells on your list increases as you gain Sorcerer levels, as shown in the Prepared Spells column of the Sorcerer Features table. Whenever that number increases, choose additional Sorcerer spells until the number of spells on your list matches the number in the Sorcerer Features table. The chosen spells must be of a level for which you have spell slots. For example, if you’re a level 3 Sorcerer, your list of prepared spells can include six Sorcerer spells of level 1 or 2 in any combination.',
        'If another Sorcerer feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Sorcerer spells for you.',
        'Changing Your Prepared Spells. Whenever you gain a Sorcerer level, you can replace one spell on your list with another Sorcerer spell for which you have spell slots.',
        'Spellcasting Ability. Charisma is your spellcasting ability for your Sorcerer spells.',
        'Spellcasting Focus. You can use an Arcane Focus as a Spellcasting Focus for your Sorcerer spells.',
      ].join('\n'),
      spellcasting: { ability: 'cha', slots: FULL_SLOTS, restore: 'long' },
      choices: [
        {
          id: 'cantrips',
          label: 'Sorcerer cantrips',
          count: { 1: 4, 4: 5, 10: 6 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['sorcerer'] }, min: 0, max: 0 },
        },
        {
          id: 'prepared',
          label: 'Prepared Sorcerer spells',
          count: PREPARED,
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['sorcerer'] }, min: 1, max: 'slots' },
        },
      ],
    },
    {
      id: 'innate-sorcery',
      name: 'Innate Sorcery',
      level: 1,
      text: [
        'An event in your past left an indelible mark on you, infusing you with simmering magic. As a Bonus Action, you can unleash that magic for 1 minute, during which you gain the following benefits:',
        'The spell save DC of your Sorcerer spells increases by 1.',
        'You have Advantage on the attack rolls of Sorcerer spells you cast.',
        'You can use this feature twice, and you regain all expended uses of it when you finish a Long Rest.',
      ].join('\n'),
      tracker: { id: 'innate-sorcery', name: 'Innate Sorcery', max: 2, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'font-of-magic',
      name: 'Font of Magic',
      level: 2,
      text: [
        'You can tap into the wellspring of magic within yourself. This wellspring is represented by Sorcery Points, which allow you to create a variety of magical effects.',
        'You have 2 Sorcery Points, and you gain more as you reach higher levels, as shown in the Sorcery Points column of the Sorcerer Features table. You can’t have more Sorcery Points than the number shown in the table for your level. You regain all expended Sorcery Points when you finish a Long Rest.',
        'You can use your Sorcery Points to fuel the options below, along with other features, such as Metamagic, that use those points.',
        'Converting Spell Slots to Sorcery Points. You can expend a spell slot to gain a number of Sorcery Points equal to the slot’s level (no action required).',
        'Creating Spell Slots. As a Bonus Action, you can transform unexpended Sorcery Points into one spell slot. The Creating Spell Slots table shows the cost of creating a spell slot of a given level, and it lists the minimum Sorcerer level you must be to create a slot. You can create a spell slot no higher than level 5.',
        'Any spell slot you create with this feature vanishes when you finish a Long Rest.',
        // The Creating Spell Slots table, a line for each of its rows.
        ...[[1, 2, 2], [2, 3, 3], [3, 5, 5], [4, 6, 7], [5, 7, 9]].map(
          ([slot, cost, level]) => `Level ${slot} spell slot: ${cost} Sorcery Points, min. Sorcerer level ${level}`,
        ),
      ].join('\n'),
      // As many as the level, in the table.
      tracker: { id: 'sorcery-points', name: 'Sorcery Points', max: { perLevel: 1 }, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'metamagic',
      name: 'Metamagic',
      level: 2,
      text: [
        'Because your magic flows from within, you can alter your spells to suit your needs; you gain two Metamagic options of your choice from “Metamagic Options” later in this class’s description. You use the chosen options to temporarily modify spells you cast. To use an option, you must spend the number of Sorcery Points that it costs.',
        'You can use only one Metamagic option on a spell when you cast it unless otherwise noted in one of those options.',
        'Whenever you gain a Sorcerer level, you can replace one of your Metamagic options with one you don’t know. You gain two more options at Sorcerer level 10 and two more at Sorcerer level 17.',
      ].join('\n'),
      choices: [
        { id: 'metamagic', label: 'Metamagic options', count: { 1: 2, 10: 4, 17: 6 }, kind: 'plain', options: metamagicOptions },
      ],
    },
    {
      id: 'sorcerer-subclass',
      name: 'Sorcerer Subclass',
      level: 3,
      text: 'You gain a Sorcerer subclass of your choice. The Draconic Sorcery subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Sorcerer levels. For the rest of your career, you gain each of your subclass’s features that are of your Sorcerer level or lower.',
      choices: [
        { id: 'subclass', label: 'Sorcerer subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Sorcerer', '8, 12, and 16'),
    {
      id: 'sorcerous-restoration',
      name: 'Sorcerous Restoration',
      level: 5,
      text: 'When you finish a Short Rest, you can regain expended Sorcery Points, but no more than a number equal to half your Sorcerer level (round down). Once you use this feature, you can’t do so again until you finish a Long Rest.',
      // Half the level, rounded down.
      column: {
        name: 'Sorcery Points to recover',
        values: { 5: '2', 6: '3', 8: '4', 10: '5', 12: '6', 14: '7', 16: '8', 18: '9', 20: '10' },
      },
      tracker: {
        id: 'sorcerous-restoration', name: 'Sorcerous Restoration', max: 1, shortRest: 0, longRest: 'all',
        note: 'Change your Sorcery Points yourself.',
      },
    },
    {
      id: 'sorcery-incarnate',
      name: 'Sorcery Incarnate',
      level: 7,
      text: [
        'If you have no uses of Innate Sorcery left, you can use it if you spend 2 Sorcery Points when you take the Bonus Action to activate it.',
        'In addition, while your Innate Sorcery feature is active, you can use up to two of your Metamagic options on each spell you cast.',
      ].join('\n'),
    },
    laterImprovement(8),
    laterImprovement(12),
    laterImprovement(16),
    epicBoon('Sorcerer', 'Boon of Dimensional Travel', { spellcasting: true }),
    {
      id: 'arcane-apotheosis',
      name: 'Arcane Apotheosis',
      level: 20,
      text: 'While your Innate Sorcery feature is active, you can use one Metamagic option on each of your turns without spending Sorcery Points on it.',
    },
  ],
};

export const draconic: Subclass = {
  id: 'draconic',
  name: 'Draconic Sorcery',
  classId: 'sorcerer',
  edition: '5.5e',
  source: 'srd',
  description: [
    'Breathe the Magic of Dragons',
    'Your innate magic comes from the gift of a dragon. Perhaps an ancient dragon facing death bequeathed some of its magical power to you or your ancestor. You might have absorbed magic from a site infused with dragons’ power. Or perhaps you handled a treasure taken from a dragon’s hoard that was steeped in draconic power. Or you might have a dragon for an ancestor.',
  ].join('\n'),
  choices: [],
  features: [
    {
      id: 'draconic-resilience',
      name: 'Draconic Resilience',
      level: 3,
      text: [
        'The magic in your body manifests physical traits of your draconic gift. Your Hit Point maximum increases by 3, and it increases by 1 whenever you gain another Sorcerer level.',
        'Parts of you are also covered by dragon-like scales. While you aren’t wearing armor, your base Armor Class equals 10 plus your Dexterity and Charisma modifiers.',
      ].join('\n'),
      effects: [
        // 3 at level 3 and 1 more each level is always the level itself.
        { kind: 'bonus', target: 'hpMax', value: { perLevel: 1 } },
        { kind: 'unarmoredAc', abilities: ['dex', 'cha'] },
      ],
    },
    {
      id: 'draconic-spells',
      name: 'Draconic Spells',
      level: 3,
      text: [
        'When you reach a Sorcerer level specified in the Draconic Spells table, you thereafter always have the listed spells prepared.',
        'Level 3: Alter Self, Chromatic Orb, Command, Dragon’s Breath',
        'Level 5: Fear, Fly',
        'Level 7: Arcane Eye, Charm Monster',
        'Level 9: Legend Lore, Summon Dragon',
      ].join('\n'),
      effects: [
        {
          kind: 'spells',
          spells: {
            3: ['alter-self', 'chromatic-orb', 'command', 'dragons-breath'],
            5: ['fear', 'fly'],
            7: ['arcane-eye', 'charm-monster'],
            9: ['legend-lore', 'summon-dragon'],
          },
        },
        // From Dragon Companion. Here, so that the spell isn't listed twice.
        { kind: 'spells', spells: { 18: ['summon-dragon'] }, free: { uses: 1, shortRest: 0, longRest: 'all' } },
      ],
    },
    {
      id: 'elemental-affinity',
      name: 'Elemental Affinity',
      level: 6,
      text: [
        'Your draconic magic has an affinity with a damage type associated with dragons. Choose one of those types: Acid, Cold, Fire, Lightning, or Poison.',
        'You have Resistance to that damage type, and when you cast a spell that deals damage of that type, you can add your Charisma modifier to one damage roll of that spell.',
      ].join('\n'),
      choices: [
        {
          id: 'elemental-affinity',
          label: 'Elemental Affinity',
          count: { 1: 1 },
          kind: 'plain',
          options: ['Acid', 'Cold', 'Fire', 'Lightning', 'Poison'].map((name) => ({ id: name.toLowerCase(), name })),
        },
      ],
    },
    {
      id: 'dragon-wings',
      name: 'Dragon Wings',
      level: 14,
      text: [
        'As a Bonus Action, you can cause draconic wings to appear on your back. The wings last for 1 hour or until you dismiss them (no action required). For the duration, you have a Fly Speed of 60 feet.',
        'Once you use this feature, you can’t use it again until you finish a Long Rest unless you spend 3 Sorcery Points (no action required) to restore your use of it.',
      ].join('\n'),
      tracker: { id: 'dragon-wings', name: 'Dragon Wings', max: 1, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'dragon-companion',
      name: 'Dragon Companion',
      level: 18,
      text: [
        'You can cast Summon Dragon without a Material component. You can also cast it once without a spell slot, and you regain the ability to cast it in this way when you finish a Long Rest.',
        'Whenever you start casting the spell, you can modify it so that it doesn’t require Concentration. If you do so, the spell’s duration becomes 1 minute for that casting.',
      ].join('\n'),
    },
  ],
};
