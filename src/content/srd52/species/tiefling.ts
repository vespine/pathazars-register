import type { Species } from '../../../rules/types';
import { lineage, sizeChoice, spellAbilityChoice } from '../shared/lineages';

export const tiefling: Species = {
  id: 'tiefling',
  name: 'Tiefling',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  // Blank until he chooses it.
  size: '',
  speed: 30,
  choices: [
    sizeChoice('about 4–7 feet tall', 'about 3–4 feet tall'),
    // Of the species itself, as two of its traits use it.
    {
      ...spellAbilityChoice('Fiendish Legacy', 'int', 'wis', 'cha'),
      note: 'Used for the spells of your legacy, and for Thaumaturgy.',
    },
  ],
  features: [
    {
      id: 'darkvision',
      name: 'Darkvision',
      level: 1,
      text: 'You have Darkvision with a range of 60 feet.',
    },
    {
      id: 'fiendish-legacy',
      name: 'Fiendish Legacy',
      level: 1,
      text: [
        'You are the recipient of a legacy that grants you supernatural abilities. Choose a legacy from the Fiendish Legacies table. You gain the level 1 benefit of the chosen legacy.',
        'When you reach character levels 3 and 5, you learn a higher-level spell, as shown on the table. You always have that spell prepared. You can cast it once without a spell slot, and you regain the ability to cast it in that way when you finish a Long Rest. You can also cast the spell using any spell slots you have of the appropriate level.',
        'Intelligence, Wisdom, or Charisma is your spellcasting ability for the spells you cast with this trait (choose the ability when you select the legacy).',
      ].join('\n'),
      choices: [
        {
          id: 'fiendish-legacy',
          label: 'Fiendish Legacy',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            lineage(
              'abyssal', 'Abyssal',
              'You have Resistance to Poison damage. You also know the Poison Spray cantrip.',
              'Ray of Sickness', 'Hold Person',
              ['poison-spray', 'ray-of-sickness', 'hold-person'],
            ),
            lineage(
              'chthonic', 'Chthonic',
              'You have Resistance to Necrotic damage. You also know the Chill Touch cantrip.',
              'False Life', 'Ray of Enfeeblement',
              ['chill-touch', 'false-life', 'ray-of-enfeeblement'],
            ),
            lineage(
              'infernal', 'Infernal',
              'You have Resistance to Fire damage. You also know the Fire Bolt cantrip.',
              'Hellish Rebuke', 'Darkness',
              ['fire-bolt', 'hellish-rebuke', 'darkness'],
            ),
          ],
        },
      ],
    },
    {
      id: 'otherworldly-presence',
      name: 'Otherworldly Presence',
      level: 1,
      text: 'You know the Thaumaturgy cantrip. When you cast it with this trait, the spell uses the same spellcasting ability you use for your Fiendish Legacy trait.',
      effects: [{ kind: 'spells', spells: { 1: ['thaumaturgy'] } }],
    },
  ],
};
