import type { Species } from '../../../rules/types';
import { spellAbilityChoice } from '../shared/lineages';

export const gnome: Species = {
  id: 'gnome',
  name: 'Gnome',
  edition: '5.5e',
  source: 'srd',
  creatureType: 'Humanoid',
  size: 'Small',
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
      id: 'gnomish-cunning',
      name: 'Gnomish Cunning',
      level: 1,
      text: 'You have Advantage on Intelligence, Wisdom, and Charisma saving throws.',
    },
    {
      id: 'gnomish-lineage',
      name: 'Gnomish Lineage',
      level: 1,
      text: 'You are part of a lineage that grants you supernatural abilities. Choose one of the following options; whichever one you choose, Intelligence, Wisdom, or Charisma is your spellcasting ability for the spells you cast with this trait (choose the ability when you select the lineage):',
      choices: [
        {
          id: 'gnomish-lineage',
          label: 'Gnomish Lineage',
          count: { 1: 1 },
          kind: 'plain',
          options: [
            {
              id: 'forest-gnome',
              name: 'Forest Gnome',
              text: 'You know the Minor Illusion cantrip. You also always have the Speak with Animals spell prepared. You can cast it without a spell slot a number of times equal to your Proficiency Bonus, and you regain all expended uses when you finish a Long Rest. You can also use any spell slots you have to cast the spell.',
              effects: [
                { kind: 'spells', spells: { 1: ['minor-illusion'] } },
                {
                  kind: 'spells',
                  spells: { 1: ['speak-with-animals'] },
                  free: { uses: { proficiencyBonus: true }, shortRest: 0, longRest: 'all' },
                },
              ],
            },
            {
              id: 'rock-gnome',
              name: 'Rock Gnome',
              text: 'You know the Mending and Prestidigitation cantrips. In addition, you can spend 10 minutes casting Prestidigitation to create a Tiny clockwork device (AC 5, 1 HP), such as a toy, fire starter, or music box. When you create the device, you determine its function by choosing one effect from Prestidigitation; the device produces that effect whenever you or another creature takes a Bonus Action to activate it with a touch. If the chosen effect has options within it, you choose one of those options for the device when you create it. For example, if you choose the spell’s ignite-extinguish effect, you determine whether the device ignites or extinguishes fire; the device doesn’t do both. You can have three such devices in existence at a time, and each falls apart 8 hours after its creation or when you dismantle it with a touch as a Utilize action.',
              effects: [{ kind: 'spells', spells: { 1: ['mending', 'prestidigitation'] } }],
            },
          ],
        },
        spellAbilityChoice('Gnomish Lineage', 'int', 'wis', 'cha'),
      ],
    },
  ],
};
