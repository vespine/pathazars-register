import type { Subclass } from '../../../rules/types';

export const berserker: Subclass = {
  id: 'berserker',
  name: 'Path of the Berserker',
  classId: 'barbarian',
  edition: '5.5e',
  source: 'srd',
  choices: [],
  features: [
    {
      id: 'frenzy',
      name: 'Frenzy',
      level: 3,
      text: 'If you use Reckless Attack while your Rage is active, you deal extra damage to the first target you hit on your turn with a Strength-based attack. To determine the extra damage, roll a number of d6s equal to your Rage Damage bonus, and add them together. The damage has the same type as the weapon or Unarmed Strike used for the attack.',
    },
  ],
};
