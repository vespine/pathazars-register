import type { Effect, Option, Species } from '../../../rules/types';
import { abilityOptions } from '../shared/abilities';
import { skillOptions } from '../shared/skills';

/** A row of the Elven Lineages table: what it gives at levels 1, 3 and 5, and the ids of its spells. */
const lineage = (
  id: string, name: string, first: string, third: string, fifth: string,
  [cantrip, atThree, atFive]: [string, string, string], effects: Effect[] = [],
): Option => ({
  id,
  name,
  text: [`Level 1: ${first}`, `Level 3: ${third}`, `Level 5: ${fifth}`].join('\n'),
  effects: [
    ...effects,
    { kind: 'spells', spells: { 1: [cantrip] } },
    {
      kind: 'spells',
      spells: { 3: [atThree], 5: [atFive] },
      free: { uses: 1, shortRest: 0, longRest: 'all' },
    },
  ],
});

export const elf: Species = {
  id: 'elf',
  name: 'Elf',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Medium',
  speed: 30,
  choices: [],
  features: [
    {
      id: 'darkvision',
      name: 'Darkvision',
      level: 1,
      text: 'You have Darkvision with a range of 60 feet.',
    },
    {
      id: 'elven-lineage',
      name: 'Elven Lineage',
      level: 1,
      text: [
        'You are part of a lineage that grants you supernatural abilities. Choose a lineage from the Elven Lineages table. You gain the level 1 benefit of that lineage.',
        'When you reach character levels 3 and 5, you learn a higher-level spell, as shown on the table. You always have that spell prepared. You can cast it once without a spell slot, and you regain the ability to cast it in that way when you finish a Long Rest. You can also cast the spell using any spell slots you have of the appropriate level.',
        'Intelligence, Wisdom, or Charisma is your spellcasting ability for the spells you cast with this trait (choose the ability when you select the lineage).',
      ].join('\n'),
      choices: [
        {
          id: 'elven-lineage',
          label: 'Elven Lineage',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            lineage(
              'drow', 'Drow',
              'The range of your Darkvision increases to 120 feet. You also know the Dancing Lights cantrip.',
              'Faerie Fire', 'Darkness',
              ['dancing-lights', 'faerie-fire', 'darkness'],
            ),
            lineage(
              'high-elf', 'High Elf',
              'You know the Prestidigitation cantrip. Whenever you finish a Long Rest, you can replace that cantrip with a different cantrip from the Wizard spell list.',
              'Detect Magic', 'Misty Step',
              ['prestidigitation', 'detect-magic', 'misty-step'],
            ),
            lineage(
              'wood-elf', 'Wood Elf',
              'Your Speed increases to 35 feet. You also know the Druidcraft cantrip.',
              'Longstrider', 'Pass without Trace',
              ['druidcraft', 'longstrider', 'pass-without-trace'],
              [{ kind: 'bonus', target: 'speed', value: 5 }],
            ),
          ],
        },
        {
          id: 'spellcasting-ability',
          label: 'Elven Lineage spellcasting ability',
          count: { 1: 1 },
          kind: 'plain',
          options: abilityOptions('int', 'wis', 'cha').map((o) => ({
            ...o,
            effects: [{ kind: 'spellAbility', ability: o.id }],
          })),
        },
      ],
    },
    {
      id: 'fey-ancestry',
      name: 'Fey Ancestry',
      level: 1,
      text: 'You have Advantage on saving throws you make to avoid or end the Charmed condition.',
    },
    {
      id: 'keen-senses',
      name: 'Keen Senses',
      level: 1,
      text: 'You have proficiency in the Insight, Perception, or Survival skill.',
      choices: [
        {
          id: 'keen-senses',
          label: 'Keen Senses',
          count: { 1: 1 },
          kind: 'skill',
          options: skillOptions('insight', 'perception', 'survival'),
        },
      ],
    },
    {
      id: 'trance',
      name: 'Trance',
      level: 1,
      text: 'You don’t need to sleep, and magic can’t put you to sleep. You can finish a Long Rest in 4 hours if you spend those hours in a trancelike meditation, during which you retain consciousness.',
    },
  ],
};
