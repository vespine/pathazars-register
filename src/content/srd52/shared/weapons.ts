import type { Option } from '../../../rules/types';

export interface Weapon {
  id: string;
  name: string;
  mastery: string;
  category: 'simple' | 'martial';
  ranged: boolean;
  finesse: boolean;
  light: boolean;
}

type Trait = 'finesse' | 'light';

const weapon = (
  category: Weapon['category'], ranged: boolean, id: string, name: string, mastery: string, ...traits: Trait[]
): Weapon => ({
  id, name, mastery, category, ranged, finesse: traits.includes('finesse'), light: traits.includes('light'),
});

// The Weapons table, in its order.
const weapons: Weapon[] = [
  // Simple Melee
  weapon('simple', false, 'club', 'Club', 'Slow', 'light'),
  weapon('simple', false, 'dagger', 'Dagger', 'Nick', 'finesse', 'light'),
  weapon('simple', false, 'greatclub', 'Greatclub', 'Push'),
  weapon('simple', false, 'handaxe', 'Handaxe', 'Vex', 'light'),
  weapon('simple', false, 'javelin', 'Javelin', 'Slow'),
  weapon('simple', false, 'light-hammer', 'Light Hammer', 'Nick', 'light'),
  weapon('simple', false, 'mace', 'Mace', 'Sap'),
  weapon('simple', false, 'quarterstaff', 'Quarterstaff', 'Topple'),
  weapon('simple', false, 'sickle', 'Sickle', 'Nick', 'light'),
  weapon('simple', false, 'spear', 'Spear', 'Sap'),
  // Simple Ranged
  weapon('simple', true, 'dart', 'Dart', 'Vex', 'finesse'),
  weapon('simple', true, 'light-crossbow', 'Light Crossbow', 'Slow'),
  weapon('simple', true, 'shortbow', 'Shortbow', 'Vex'),
  weapon('simple', true, 'sling', 'Sling', 'Slow'),
  // Martial Melee
  weapon('martial', false, 'battleaxe', 'Battleaxe', 'Topple'),
  weapon('martial', false, 'flail', 'Flail', 'Sap'),
  weapon('martial', false, 'glaive', 'Glaive', 'Graze'),
  weapon('martial', false, 'greataxe', 'Greataxe', 'Cleave'),
  weapon('martial', false, 'greatsword', 'Greatsword', 'Graze'),
  weapon('martial', false, 'halberd', 'Halberd', 'Cleave'),
  weapon('martial', false, 'lance', 'Lance', 'Topple'),
  weapon('martial', false, 'longsword', 'Longsword', 'Sap'),
  weapon('martial', false, 'maul', 'Maul', 'Topple'),
  weapon('martial', false, 'morningstar', 'Morningstar', 'Sap'),
  weapon('martial', false, 'pike', 'Pike', 'Push'),
  weapon('martial', false, 'rapier', 'Rapier', 'Vex', 'finesse'),
  weapon('martial', false, 'scimitar', 'Scimitar', 'Nick', 'finesse', 'light'),
  weapon('martial', false, 'shortsword', 'Shortsword', 'Vex', 'finesse', 'light'),
  weapon('martial', false, 'trident', 'Trident', 'Topple'),
  weapon('martial', false, 'warhammer', 'Warhammer', 'Push'),
  weapon('martial', false, 'war-pick', 'War Pick', 'Sap'),
  weapon('martial', false, 'whip', 'Whip', 'Slow', 'finesse'),
  // Martial Ranged
  weapon('martial', true, 'blowgun', 'Blowgun', 'Vex'),
  weapon('martial', true, 'hand-crossbow', 'Hand Crossbow', 'Vex', 'light'),
  weapon('martial', true, 'heavy-crossbow', 'Heavy Crossbow', 'Push'),
  weapon('martial', true, 'longbow', 'Longbow', 'Slow'),
  weapon('martial', true, 'musket', 'Musket', 'Slow'),
  weapon('martial', true, 'pistol', 'Pistol', 'Vex'),
];

/** The weapons that pass `keep` as choice options, each with its mastery property. */
export const weaponOptions = (keep: (w: Weapon) => boolean): Option[] =>
  weapons.filter(keep).map(({ id, name, mastery }) => ({ id, name, text: `Mastery: ${mastery}` }));
