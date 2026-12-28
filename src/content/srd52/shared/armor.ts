import type { Armor } from '../../../rules/types';

const light = (id: string, name: string, base: number, stealthDisadvantage = false): Armor => ({
  id, name, category: 'light', base, maxDex: null, stealthDisadvantage,
});

const medium = (id: string, name: string, base: number, stealthDisadvantage = false): Armor => ({
  id, name, category: 'medium', base, maxDex: 2, stealthDisadvantage,
});

// Heavy armour ignores Dexterity.
const heavy = (id: string, name: string, base: number, strength?: number): Armor => ({
  id, name, category: 'heavy', base, maxDex: 0, stealthDisadvantage: true, ...(strength === undefined ? {} : { strength }),
});

export const armor: Armor[] = [
  light('padded', 'Padded Armor', 11, true),
  light('leather', 'Leather Armor', 11),
  light('studded-leather', 'Studded Leather Armor', 12),
  medium('hide', 'Hide Armor', 12),
  medium('chain-shirt', 'Chain Shirt', 13),
  medium('scale-mail', 'Scale Mail', 14, true),
  medium('breastplate', 'Breastplate', 14),
  medium('half-plate', 'Half Plate Armor', 15, true),
  heavy('ring-mail', 'Ring Mail', 14),
  heavy('chain-mail', 'Chain Mail', 16, 13),
  heavy('splint', 'Splint Armor', 17, 15),
  heavy('plate', 'Plate Armor', 18, 15),
];
