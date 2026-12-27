import type { Armor } from '../../../rules/types';

const light = (id: string, name: string, base: number, stealthDisadvantage = false): Armor => ({
  id, name, category: 'light', base, maxDex: null, stealthDisadvantage,
});

const medium = (id: string, name: string, base: number, stealthDisadvantage = false): Armor => ({
  id, name, category: 'medium', base, maxDex: 2, stealthDisadvantage,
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
];
