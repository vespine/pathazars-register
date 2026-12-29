import type { Choice, ClassDef, Option, Subclass } from '../../../rules/types';
import { beasts } from '../shared/beasts';
import { epicBoon } from '../shared/epicBoons';
import { improvement, laterImprovement } from '../shared/feats';
import { skillOptions } from '../shared/skills';
import { FULL_PREPARED, FULL_SLOTS } from '../shared/slots';

const skillChoice: Choice = {
  id: 'skills',
  label: 'Druid skills',
  count: { 1: 2 },
  kind: 'skill',
  options: skillOptions(
    'animal-handling', 'arcana', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival',
  ),
};

const equipmentChoice: Choice = {
  id: 'equipment',
  label: 'Druid starting equipment',
  count: { 1: 1 },
  kind: 'equipment',
  options: [
    {
      id: 'a',
      name: 'A',
      text: 'Leather Armor, Shield, Sickle, Druidic Focus (Quarterstaff), Explorer’s Pack, Herbalism Kit, 9 GP',
    },
    { id: 'b', name: 'B', text: '50 GP' },
  ],
};

// A feature's own level hides its choices and tracker until then, so their counts start at 1.
export const druid: ClassDef = {
  id: 'druid',
  name: 'Druid',
  edition: '5.5e',
  source: 'srd',
  hitDie: 8,
  fixedHp: 5,
  saves: ['int', 'wis'],
  weapons: ['Simple weapons'],
  armor: ['light'],
  shields: true,
  tools: ['Herbalism Kit'],
  suggestedScores: { str: 8, dex: 12, con: 14, int: 13, wis: 15, cha: 10 },
  choices: [skillChoice, equipmentChoice],
  features: [
    {
      id: 'spellcasting',
      name: 'Spellcasting',
      level: 1,
      text: [
        'You have learned to cast spells through studying the mystical forces of nature. See “Spells” for the rules on spellcasting. The information below details how you use those rules with Druid spells, which appear on the Druid spell list later in the class’s description.',
        'Cantrips. You know two cantrips of your choice from the Druid spell list. Druidcraft and Produce Flame are recommended.',
        'Whenever you gain a Druid level, you can replace one of your cantrips with another cantrip of your choice from the Druid spell list.',
        'When you reach Druid levels 4 and 10, you learn another cantrip of your choice from the Druid spell list, as shown in the Cantrips column of the Druid Features table.',
        'Spell Slots. The Druid Features table shows how many spell slots you have to cast your level 1+ spells. You regain all expended slots when you finish a Long Rest.',
        'Prepared Spells of Level 1+. You prepare the list of level 1+ spells that are available for you to cast with this feature. To start, choose four level 1 spells from the Druid spell list. Animal Friendship, Cure Wounds, Faerie Fire, and Thunderwave are recommended.',
        'The number of spells on your list increases as you gain Druid levels, as shown in the Prepared Spells column of the Druid Features table. Whenever that number increases, choose additional spells from the Druid spell list until the number of spells on your list matches the number on the table. The chosen spells must be of a level for which you have spell slots. For example, if you’re a level 3 Druid, your list of prepared spells can include six spells of levels 1 and 2 in any combination.',
        'If another Druid feature gives you spells that you always have prepared, those spells don’t count against the number of spells you can prepare with this feature, but those spells otherwise count as Druid spells for you.',
        'Changing Your Prepared Spells. Whenever you finish a Long Rest, you can change your list of prepared spells, replacing any of the spells with other Druid spells for which you have spell slots.',
        'Spellcasting Ability. Wisdom is your spellcasting ability for your Druid spells.',
        'Spellcasting Focus. You can use a Druidic Focus as a Spellcasting Focus for your Druid spells.',
      ].join('\n'),
      spellcasting: { ability: 'wis', slots: FULL_SLOTS, restore: 'long' },
      choices: [
        {
          id: 'cantrips',
          label: 'Druid cantrips',
          count: { 1: 2, 4: 3, 10: 4 },
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['druid'] }, min: 0, max: 0 },
        },
        {
          id: 'prepared',
          label: 'Prepared Druid spells',
          count: FULL_PREPARED,
          kind: 'spell',
          options: [],
          spells: { lists: { 1: ['druid'] }, min: 1, max: 'slots' },
        },
      ],
    },
    {
      id: 'druidic',
      name: 'Druidic',
      level: 1,
      text: [
        'You know Druidic, the secret language of Druids. While learning this ancient tongue, you also unlocked the magic of communicating with animals; you always have the Speak with Animals spell prepared.',
        'You can use Druidic to leave hidden messages. You and others who know Druidic automatically spot such a message. Others spot the message’s presence with a successful DC 15 Intelligence (Investigation) check but can’t decipher it without magic.',
      ].join('\n'),
      effects: [
        { kind: 'training', training: { languages: ['Druidic'] } },
        { kind: 'spells', spells: { 1: ['speak-with-animals'] } },
      ],
    },
    {
      id: 'primal-order',
      name: 'Primal Order',
      level: 1,
      text: 'You have dedicated yourself to one of the following sacred roles of your choice.',
      choices: [
        {
          id: 'primal-order',
          label: 'Primal Order',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'magician',
              name: 'Magician',
              text: 'You know one extra cantrip from the Druid spell list. In addition, your mystical connection to nature gives you a bonus to your Intelligence (Arcana or Nature) checks. The bonus equals your Wisdom modifier (minimum bonus of +1).',
              effects: [{ kind: 'skillBonus', skills: ['arcana', 'nature'], value: { ability: 'wis', min: 1 } }],
              choices: [
                {
                  id: 'cantrip',
                  label: 'Magician cantrip',
                  count: { 1: 1 },
                  kind: 'spell',
                  options: [],
                  spells: { lists: { 1: ['druid'] }, min: 0, max: 0 },
                },
              ],
            },
            {
              id: 'warden',
              name: 'Warden',
              text: 'Trained for battle, you gain proficiency with Martial weapons and training with Medium armor.',
              effects: [{ kind: 'training', training: { weapons: ['Martial weapons'], armor: ['medium'] } }],
            },
          ],
        },
      ],
    },
    {
      id: 'wild-shape',
      name: 'Wild Shape',
      level: 2,
      text: [
        'The power of nature allows you to assume the form of an animal. As a Bonus Action, you shape-shift into a Beast form that you have learned for this feature (see “Known Forms” below). You stay in that form for a number of hours equal to half your Druid level or until you use Wild Shape again, have the Incapacitated condition, or die. You can also leave the form early as a Bonus Action.',
        'Number of Uses. You can use Wild Shape twice. You regain one expended use when you finish a Short Rest, and you regain all expended uses when you finish a Long Rest.',
        'You gain additional uses when you reach certain Druid levels, as shown in the Wild Shape column of the Druid Features table.',
        'Known Forms. You know four Beast forms for this feature, chosen from among Beast stat blocks that have a maximum Challenge Rating of 1/4 and that lack a Fly Speed (see “Animals” in “Monsters” for stat block options). The Rat, Riding Horse, Spider, and Wolf are recommended. Whenever you finish a Long Rest, you can replace one of your known forms with another eligible form.',
        'When you reach certain Druid levels, your number of known forms and the maximum Challenge Rating for those forms increases, as shown in the Beast Shapes table. In addition, starting at level 8, you can adopt a form that has a Fly Speed.',
        'When choosing known forms, you may look in other sources for eligible Beasts if the Game Master permits you to do so.',
        // The Beast Shapes table, a line for each of its rows.
        'Druid level 2: 4 known forms, Max CR 1/4, no Fly Speed',
        'Druid level 4: 6 known forms, Max CR 1/2, no Fly Speed',
        'Druid level 8: 8 known forms, Max CR 1, Fly Speed',
        'Rules While Shape-Shifted. While in a form, you retain your personality, memories, and ability to speak, and the following rules apply:',
        'Temporary Hit Points. When you assume a Wild Shape form, you gain a number of Temporary Hit Points equal to your Druid level.',
        'Game Statistics. Your game statistics are replaced by the Beast’s stat block, but you retain your creature type; Hit Points; Hit Point Dice; Intelligence, Wisdom, and Charisma scores; class features; languages; and feats. You also retain your skill and saving throw proficiencies and use your Proficiency Bonus for them, in addition to gaining the proficiencies of the creature. If a skill or saving throw modifier in the Beast’s stat block is higher than yours, use the one in the stat block.',
        'No Spellcasting. You can’t cast spells, but shape-shifting doesn’t break your Concentration or otherwise interfere with a spell you’ve already cast.',
        'Objects. Your ability to handle objects is determined by the form’s limbs rather than your own. In addition, you choose whether your equipment falls in your space, merges into your new form, or is worn by it. Worn equipment functions as normal, but the GM decides whether it’s practical for the new form to wear a piece of equipment based on the creature’s size and shape. Your equipment doesn’t change size or shape to match the new form, and any equipment that the new form can’t wear must either fall to the ground or merge with the form. Equipment that merges with the form has no effect while you’re in that form.',
      ].join('\n'),
      column: { name: 'Max CR', values: { 1: '1/4', 4: '1/2', 8: '1' } },
      tracker: { id: 'wild-shape', name: 'Wild Shape', max: { 1: 2, 6: 3, 17: 4 }, shortRest: 1, longRest: 'all' },
      choices: [
        {
          id: 'known-forms',
          label: 'Known Forms',
          count: { 1: 4, 4: 6, 8: 8 },
          kind: 'plain',
          options: beasts,
          note: 'CR is Challenge Rating: how tough the beast is.',
        },
      ],
    },
    {
      id: 'wild-companion',
      name: 'Wild Companion',
      level: 2,
      text: [
        'You can summon a nature spirit that assumes an animal form to aid you. As a Magic action, you can expend a spell slot or a use of Wild Shape to cast the Find Familiar spell without Material components.',
        'When you cast the spell in this way, the familiar is Fey and disappears when you finish a Long Rest.',
      ].join('\n'),
      spellsToRead: ['find-familiar'],
    },
    {
      id: 'druid-subclass',
      name: 'Druid Subclass',
      level: 3,
      text: 'You gain a Druid subclass of your choice. The Circle of the Land subclass is detailed after this class’s description. A subclass is a specialization that grants you features at certain Druid levels. For the rest of your career, you gain each of your subclass’s features that are of your Druid level or lower.',
      choices: [
        { id: 'subclass', label: 'Druid subclass', count: { 1: 1 }, kind: 'subclass', options: [] },
      ],
    },
    improvement('Druid', '8, 12, and 16'),
    {
      id: 'wild-resurgence',
      name: 'Wild Resurgence',
      level: 5,
      text: [
        'Once on each of your turns, if you have no uses of Wild Shape left, you can give yourself one use by expending a spell slot (no action required).',
        'In addition, you can expend one use of Wild Shape (no action required) to give yourself a level 1 spell slot, but you can’t do so again until you finish a Long Rest.',
      ].join('\n'),
      // Only the second part is limited.
      tracker: { id: 'wild-resurgence', name: 'Wild Resurgence: level 1 slot', max: 1, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'elemental-fury',
      name: 'Elemental Fury',
      level: 7,
      text: 'The might of the elements flows through you. You gain one of the following options of your choice.',
      choices: [
        {
          id: 'elemental-fury',
          label: 'Elemental Fury',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'potent-spellcasting',
              name: 'Potent Spellcasting',
              text: 'Add your Wisdom modifier to the damage you deal with any Druid cantrip.',
            },
            {
              id: 'primal-strike',
              name: 'Primal Strike',
              text: 'Once on each of your turns when you hit a creature with an attack roll using a weapon or a Beast form’s attack in Wild Shape, you can cause the target to take an extra 1d8 Cold, Fire, Lightning, or Thunder damage (choose when you hit).',
            },
          ],
        },
      ],
    },
    laterImprovement(8),
    laterImprovement(12),
    {
      id: 'improved-elemental-fury',
      name: 'Improved Elemental Fury',
      level: 15,
      text: [
        'The option you chose for Elemental Fury grows more powerful, as detailed below.',
        'Potent Spellcasting. When you cast a Druid cantrip with a range of 10 feet or greater, the spell’s range increases by 300 feet.',
        'Primal Strike. The extra damage of your Primal Strike increases to 2d8.',
      ].join('\n'),
    },
    laterImprovement(16),
    {
      id: 'beast-spells',
      name: 'Beast Spells',
      level: 18,
      text: 'While using Wild Shape, you can cast spells in Beast form, except for any spell that has a Material component with a cost specified or that consumes its Material component.',
    },
    epicBoon('Druid', 'Boon of Dimensional Travel', { spellcasting: true }),
    {
      id: 'archdruid',
      name: 'Archdruid',
      level: 20,
      text: [
        'The vitality of nature constantly blooms within you, granting you the following benefits.',
        'Evergreen Wild Shape. Whenever you roll Initiative and have no uses of Wild Shape left, you regain one expended use of it.',
        'Nature Magician. You can convert uses of Wild Shape into a spell slot (no action required). Choose a number of your unexpended uses of Wild Shape and convert them into a single spell slot, with each use contributing 2 spell levels. For example, if you convert two uses of Wild Shape, you produce a level 4 spell slot. Once you use this benefit, you can’t do so again until you finish a Long Rest.',
        'Longevity. The primal magic that you wield causes you to age more slowly. For every ten years that pass, your body ages only one year.',
      ].join('\n'),
      tracker: { id: 'nature-magician', name: 'Nature Magician', max: 1, shortRest: 0, longRest: 'all' },
    },
  ],
};

/** A type of land, from its table: the spells it gives at levels 3, 5, 7 and 9, by name and by id. */
const landType = (
  id: string, name: string, first: string, fifth: string, seventh: string, ninth: string,
  [atThree, ...later]: [string[], string, string, string],
): Option => ({
  id,
  name,
  text: [`Level 3: ${first}`, `Level 5: ${fifth}`, `Level 7: ${seventh}`, `Level 9: ${ninth}`].join('\n'),
  effects: [{ kind: 'spells', spells: { 3: atThree, 5: [later[0]], 7: [later[1]], 9: [later[2]] } }],
});

export const land: Subclass = {
  id: 'land',
  name: 'Circle of the Land',
  classId: 'druid',
  edition: '5.5e',
  source: 'srd',
  description: [
    'Celebrate Connection to the Natural World',
    'The Circle of the Land comprises mystics and sages who safeguard ancient knowledge and rites. These Druids meet within sacred circles of trees or standing stones to whisper primal secrets in Druidic. The circle’s wisest members preside as the chief priests of their communities.',
  ].join('\n'),
  choices: [],
  features: [
    {
      id: 'circle-of-the-land-spells',
      name: 'Circle of the Land Spells',
      level: 3,
      text: 'Whenever you finish a Long Rest, choose one type of land: arid, polar, temperate, or tropical. Consult the table below that corresponds to the chosen type; you have the spells listed for your Druid level and lower prepared.',
      choices: [
        {
          id: 'land',
          label: 'Type of land',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            landType(
              'arid', 'Arid Land', 'Blur, Burning Hands, Fire Bolt', 'Fireball', 'Blight', 'Wall of Stone',
              [['blur', 'burning-hands', 'fire-bolt'], 'fireball', 'blight', 'wall-of-stone'],
            ),
            landType(
              'polar', 'Polar Land', 'Fog Cloud, Hold Person, Ray of Frost', 'Sleet Storm', 'Ice Storm', 'Cone of Cold',
              [['fog-cloud', 'hold-person', 'ray-of-frost'], 'sleet-storm', 'ice-storm', 'cone-of-cold'],
            ),
            landType(
              'temperate', 'Temperate Land', 'Misty Step, Shocking Grasp, Sleep', 'Lightning Bolt', 'Freedom of Movement', 'Tree Stride',
              [['misty-step', 'shocking-grasp', 'sleep'], 'lightning-bolt', 'freedom-of-movement', 'tree-stride'],
            ),
            landType(
              'tropical', 'Tropical Land', 'Acid Splash, Ray of Sickness, Web', 'Stinking Cloud', 'Polymorph', 'Insect Plague',
              [['acid-splash', 'ray-of-sickness', 'web'], 'stinking-cloud', 'polymorph', 'insect-plague'],
            ),
          ],
        },
      ],
    },
    {
      id: 'lands-aid',
      name: 'Land’s Aid',
      level: 3,
      text: [
        'As a Magic action, you can expend a use of your Wild Shape and choose a point within 60 feet of yourself. Vitality-giving flowers and life-draining thorns appear for a moment in a 10-foot-radius Sphere centered on that point. Each creature of your choice in the Sphere must make a Constitution saving throw against your spell save DC, taking 2d6 Necrotic damage on a failed save or half as much damage on a successful one. One creature of your choice in that area regains 2d6 Hit Points.',
        'The damage and healing increase by 1d6 when you reach Druid levels 10 (3d6) and 14 (4d6).',
      ].join('\n'),
      column: { name: 'Damage and healing', values: { 1: '2d6', 10: '3d6', 14: '4d6' } },
    },
    // One feature in the rules, but a feature has one tracker, and each of its two parts works once a Long Rest.
    {
      id: 'natural-recovery',
      name: 'Natural Recovery',
      level: 6,
      text: 'You can cast one of the level 1+ spells that you have prepared from your Circle Spells feature without expending a spell slot, and you must finish a Long Rest before you do so again.',
      tracker: { id: 'natural-recovery', name: 'Circle spell without a slot', max: 1, shortRest: 0, longRest: 'all' },
    },
    {
      id: 'natural-recovery-slots',
      name: 'Natural Recovery (spell slots)',
      level: 6,
      text: 'In addition, when you finish a Short Rest, you can choose expended spell slots to recover. The spell slots can have a combined level that is equal to or less than half your Druid level (round up), and none of them can be level 6+. For example, if you’re a level 6 Druid, you can recover up to three levels’ worth of spell slots. You can recover a level 3 spell slot, a level 2 and a level 1 spell slot, or three level 1 spell slots. Once you recover spell slots with this feature, you can’t do so again until you finish a Long Rest.',
      // Half the level, rounded up.
      column: {
        name: 'Slot levels to recover',
        values: { 6: '3', 7: '4', 9: '5', 11: '6', 13: '7', 15: '8', 17: '9', 19: '10' },
      },
      tracker: {
        id: 'natural-recovery-slots', name: 'Spell slots recovered', max: 1, shortRest: 0, longRest: 'all',
        note: 'Untick the slots yourself.',
      },
    },
    {
      id: 'natures-ward',
      name: 'Nature’s Ward',
      level: 10,
      text: [
        'You are immune to the Poisoned condition, and you have Resistance to a damage type associated with your current land choice in the Circle Spells feature, as shown in the Nature’s Ward table.',
        'Arid: Fire',
        'Polar: Cold',
        'Temperate: Lightning',
        'Tropical: Poison',
      ].join('\n'),
    },
    {
      id: 'natures-sanctuary',
      name: 'Nature’s Sanctuary',
      level: 14,
      text: [
        'As a Magic action, you can expend a use of your Wild Shape and cause spectral trees and vines to appear in a 15-foot Cube on the ground within 120 feet of yourself. They last there for 1 minute or until you have the Incapacitated condition or die. You and your allies have Half Cover while in that area, and your allies gain the current Resistance of your Nature’s Ward while there.',
        'As a Bonus Action, you can move the Cube up to 60 feet to ground within 120 feet of yourself.',
      ].join('\n'),
    },
  ],
};
