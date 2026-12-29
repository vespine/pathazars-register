import type { Choice, ClassDef, Feature, Subclass } from '../../../rules/types';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { invocations } from '../shared/invocations';
import { skillOptions } from '../shared/skills';
import { PACT_SLOTS } from '../shared/slots';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Warlock skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions('arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Warlock starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    { id: 'a', name: 'A', text: 'Leather Armor, Sickle, 2 Daggers, Arcane Focus (orb), Book (occult lore), Scholar’s Pack, 15 GP' },
    { id: 'b', name: 'B', text: '100 GP' },
  ],
};

/** Each has a feature of its own, as the table has. The spell level tells them apart. */
const mysticArcanum = (level: number, spellLevel: number, ...text: string[]): Feature => {
  const id = `mystic-arcanum-${spellLevel}`;
  const name = `Mystic Arcanum (level ${spellLevel} spell)`;
  return {
    id,
    name,
    level,
    text: text.join('\n'),
    choices: [
      {
        id,
        label: name,
        count: { 1: 1 },
        kind: 'spell',
        options: [],
        spells: { lists: { 1: ['warlock'] }, min: spellLevel, max: spellLevel },
        free: { uses: 1, shortRest: 0, longRest: 'all' },
        note: 'You cast this one without a spell slot, once between Long Rests.',
      },
    ],
  };
};

const laterArcanum = (level: number, spellLevel: number): Feature => mysticArcanum(
  level, spellLevel,
  `Choose one level ${spellLevel} Warlock spell as another arcanum. You can cast it once without expending a spell slot, and you must finish a Long Rest before you can cast it in this way again.`,
);

// A feature's own level hides its choices and tracker until then, so their counts start at 1.
export const warlock: ClassDef = {
  id: 'warlock',
  name: 'Warlock',
  edition: '5.5e',
  source: 'srd',
  hitDie: 8,
  fixedHp: 5,
  saves: ['wis', 'cha'],
  weapons: ['Simple weapons'],
  armor: ['light'],
  shields: false,
  tools: [],
  suggestedScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'eldritch-invocations',
      name: 'Eldritch Invocations',
      level: 1,
      text: [
        'You have unearthed Eldritch Invocations, pieces of forbidden knowledge that imbue you with an abiding magical ability or other lessons. You gain one invocation of your choice, such as Pact of the Tome. Invocations are described in the “Eldritch Invocation Options” section later in this class’s description.',
        'Prerequisites. If an invocation has a prerequisite, you must meet it to learn that invocation. For example, if an invocation requires you to be a level 5+ Warlock, you can select the invocation once you reach Warlock level 5.',
        'Replacing and Gaining Invocations. Whenever you gain a Warlock level, you can replace one of your invocations with another one for which you qualify. You can’t replace an invocation if it’s a prerequisite for another invocation that you have.',
        'When you gain certain Warlock levels, you gain more invocations of your choice, as shown in the Invocations column of the Warlock Features table.',
        'You can’t pick the same invocation more than once unless its description says otherwise.',
      ].join('\n'),
      choices: [
        {
          id: 'eldritch-invocations',
          label: 'Eldritch Invocations',
          count: { 1: 1, 2: 3, 5: 5, 7: 6, 9: 7, 12: 8, 15: 9, 18: 10 },
          kind: 'plain',
          // So that a feat he has isn’t offered again.
          distinct: 'feat',
          options: invocations,
          note: 'An invocation is a secret from your patron that gives you a new power for good. Some ask for a higher level, or for another invocation first. Each time you gain a level, you can swap one.',
        },
      ],
    },
    {
      id: 'pact-magic',
      name: 'Pact Magic',
      level: 1,
      text: [
        'Through occult ceremony, you have formed a pact with a mysterious entity to gain magical powers. The entity is a voice in the shadows—its identity unclear—but its boon to you is concrete: the ability to cast spells. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Warlock spells, which appear in the Warlock spell list later in the class’s description.',
        'Cantrips. You know two Warlock cantrips of your choice. Eldritch Blast and Prestidigitation are recommended. Whenever you gain a Warlock level, you can replace one of your cantrips from this feature with another Warlock cantrip of your choice.',
        'When you reach Warlock levels 4 and 10, you learn another Warlock cantrip of your choice, as shown in the Cantrips column of the Warlock Features table.',
        'Spell Slots. The Warlock Features table shows how many spell slots you have to cast your Warlock spells of levels 1–5. The table also shows the level of those slots, all of which are the same level. You regain all expended Pact Magic spell slots when you finish a Short or Long Rest.',
        'For example, when you’re a level 5 Warlock, you have two level 3 spell slots. To cast the level 1 spell Charm Person, you must spend one of those slots, and you cast it as a level 3 spell.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To start, choose two level 1 Warlock spells. Charm Person and Hex are recommended.',
        'The number of spells on your list increases as you gain Warlock levels, as shown in the Prepared Spells column of the Warlock Features table. Whenever that number increases, choose additional Warlock spells until the number of spells on your list matches the number in the table. The chosen spells must be of a level no higher than what’s shown in the table’s Slot Level column for your level. When you reach level 6, for example, you learn a new Warlock spell, which can be of levels 1–3.',
        'If another Warlock feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Warlock spells for you.',
        'Changing Your Prepared Spells. Whenever you gain a Warlock level, you can replace one spell on your list with another Warlock spell of an eligible level.',
        'Spellcasting Ability. Charisma is the spellcasting ability for your Warlock spells.',
        'Spellcasting Focus. You can use an Arcane Focus as a Spellcasting Focus for your Warlock spells.',
      ].join('\n'),
      spellcasting: { ability: 'cha', slots: PACT_SLOTS, restore: 'short' },
      choices: [
        {
          id: 'cantrips',
          label: 'Warlock cantrips',
          count: { 1: 2, 4: 3, 10: 4 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['warlock'] }, min: 0, max: 0 },
        },
        {
          id: 'prepared',
          label: 'Prepared Warlock spells',
          count: { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9, 9: 10, 11: 11, 13: 12, 15: 13, 17: 14, 19: 15 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['warlock'] }, min: 1, max: 'slots' },
          note: 'Your spell slots are always of the highest level you can cast. A spell of a lower level uses one too, and is cast at that higher level, which makes some spells stronger.',
        },
      ],
    },
    {
      id: 'magical-cunning',
      name: 'Magical Cunning',
      level: 2,
      text: 'You can perform an esoteric rite for 1 minute. At the end of it, you regain expended Pact Magic spell slots but no more than a number equal to half your maximum (round up). Once you use this feature, you can’t do so again until you finish a Long Rest.',
      // Half the slots, rounded up. Eldritch Master makes it all of them.
      column: { name: 'Slots to recover', values: { 2: '1', 11: '2', 20: 'all' } },
      tracker: {
        id: 'magical-cunning', name: 'Magical Cunning', max: 1, shortRest: 0, longRest: 'all',
        note: 'Untick the slots yourself.',
      },
    },
    {
      id: 'warlock-subclass',
      name: 'Warlock Subclass',
      level: 3,
      text: 'You gain a Warlock subclass of your choice. The Fiend Patron subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Warlock levels. For the rest of your career, you gain each of your subclass’s features that are of your Warlock level or lower.',
      choices: [
        { id: 'subclass', label: 'Warlock subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Warlock', '8, 12, and 16'),
    laterImprovement(8),
    {
      id: 'contact-patron',
      name: 'Contact Patron',
      level: 9,
      text: [
        'In the past, you usually contacted your patron through intermediaries. Now you can communicate directly; you always have the Contact Other Plane spell prepared. With this feature, you can cast the spell without expending a spell slot to contact your patron, and you automatically succeed on the spell’s saving throw.',
        'Once you cast the spell with this feature, you can’t do so in this way again until you finish a Long Rest.',
      ].join('\n'),
      effects: [{ kind: 'spells', spells: { 1: ['contact-other-plane'] }, free: { uses: 1, shortRest: 0, longRest: 'all' } }],
    },
    mysticArcanum(
      11, 6,
      'Your patron grants you a magical secret called an arcanum. Choose one level 6 Warlock spell as this arcanum.',
      'You can cast your arcanum spell once without expending a spell slot, and you must finish a Long Rest before you can cast it in this way again.',
      'As shown in the Warlock Features table, you gain another Warlock spell of your choice that can be cast in this way when you reach Warlock levels 13 (level 7 spell), 15 (level 8 spell), and 17 (level 9 spell). You regain all uses of your Mystic Arcanum when you finish a Long Rest.',
      'Whenever you gain a Warlock level, you can replace one of your arcanum spells with another Warlock spell of the same level.',
    ),
    laterImprovement(12),
    laterArcanum(13, 7),
    laterArcanum(15, 8),
    laterImprovement(16),
    laterArcanum(17, 9),
    // Without Boon of Spell Recall, which asks for the Spellcasting feature. Pact Magic is another, and by
    // then has no slots of levels 1 to 4, the only ones that the boon can save.
    epicBoon('Warlock', 'Boon of Fate'),
    {
      id: 'eldritch-master',
      name: 'Eldritch Master',
      level: 20,
      text: 'When you use your Magical Cunning feature, you regain all your expended Pact Magic spell slots.',
    },
  ],
};

export const fiend: Subclass = {
  id: 'fiend',
  name: 'Fiend Patron',
  classId: 'warlock',
  edition: '5.5e',
  source: 'srd',
  description: [
    'Make a Deal with the Lower Planes',
    'Your pact draws on the Lower Planes, the realms of perdition. You might forge a bargain with a demon lord, an archdevil, or another fiend that is especially mighty. That patron’s aims are evil—the corruption or destruction of all things, ultimately including you—and your path is defined by the extent to which you strive against those aims.',
  ].join('\n'),
  choices: [],
  features: [
    {
      id: 'dark-ones-blessing',
      name: 'Dark One’s Blessing',
      level: 3,
      text: 'When you reduce an enemy to 0 Hit Points, you gain Temporary Hit Points equal to your Charisma modifier plus your Warlock level (minimum of 1 Temporary Hit Point). You also gain this benefit if someone else reduces an enemy within 10 feet of you to 0 Hit Points.',
    },
    {
      id: 'fiend-spells',
      name: 'Fiend Spells',
      level: 3,
      text: [
        'The magic of your patron ensures you always have certain spells ready; when you reach a Warlock level specified in the Fiend Spells table, you thereafter always have the listed spells prepared.',
        'Level 3: Burning Hands, Command, Scorching Ray, Suggestion',
        'Level 5: Fireball, Stinking Cloud',
        'Level 7: Fire Shield, Wall of Fire',
        'Level 9: Geas, Insect Plague',
      ].join('\n'),
      effects: [
        {
          kind: 'spells',
          spells: {
            3: ['burning-hands', 'command', 'scorching-ray', 'suggestion'],
            5: ['fireball', 'stinking-cloud'],
            7: ['fire-shield', 'wall-of-fire'],
            9: ['geas', 'insect-plague'],
          },
        },
      ],
    },
    {
      id: 'dark-ones-own-luck',
      name: 'Dark One’s Own Luck',
      level: 6,
      text: [
        'You can call on your fiendish patron to alter fate in your favor. When you make an ability check or a saving throw, you can use this feature to add 1d10 to your roll. You can do so after seeing the roll but before any of the roll’s effects occur.',
        'You can use this feature a number of times equal to your Charisma modifier (minimum of once), but you can use it no more than once per roll. You regain all expended uses when you finish a Long Rest.',
      ].join('\n'),
      tracker: {
        id: 'dark-ones-own-luck', name: 'Dark One’s Own Luck', max: { ability: 'cha', min: 1 }, shortRest: 0, longRest: 'all',
        note: 'Each adds 1d10 to an ability check or a saving throw.',
      },
    },
    {
      id: 'fiendish-resilience',
      name: 'Fiendish Resilience',
      level: 10,
      text: 'Choose one damage type, other than Force, whenever you finish a Short or Long Rest. You have Resistance to that damage type until you choose a different one with this feature.',
      choices: [
        {
          id: 'fiendish-resilience',
          label: 'Fiendish Resilience',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            'Acid', 'Bludgeoning', 'Cold', 'Fire', 'Lightning', 'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Radiant', 'Slashing', 'Thunder',
          ].map((name) => ({ id: name.toLowerCase(), name })),
          note: 'Damage of this type only half hurts you. You can choose again after each Short or Long Rest.',
        },
      ],
    },
    {
      id: 'hurl-through-hell',
      name: 'Hurl Through Hell',
      level: 14,
      text: [
        'Once per turn when you hit a creature with an attack roll, you can try to instantly transport the target through the Lower Planes. The target must succeed on a Charisma saving throw against your spell save DC, or the target disappears and hurtles through a nightmare landscape. The target takes 8d10 Psychic damage if it isn’t a Fiend, and it has the Incapacitated condition until the end of your next turn, when it returns to the space it previously occupied or the nearest unoccupied space.',
        'Once you use this feature, you can’t use it again until you finish a Long Rest unless you expend a Pact Magic spell slot (no action required) to restore your use of it.',
      ].join('\n'),
      tracker: {
        id: 'hurl-through-hell', name: 'Hurl Through Hell', max: 1, shortRest: 0, longRest: 'all',
        note: 'Spending a Pact Magic spell slot restores it too.',
      },
    },
  ],
};
