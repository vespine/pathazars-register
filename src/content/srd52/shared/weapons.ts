import type { Option } from '../../../rules/types';

const weapon = (id: string, name: string, mastery: string): Option => ({
  id,
  name,
  text: `Mastery: ${mastery}`,
});

/** Simple and Martial Melee weapons, with each one's mastery property. */
export const meleeWeapons: Option[] = [
  // Simple
  weapon('club', 'Club', 'Slow'),
  weapon('dagger', 'Dagger', 'Nick'),
  weapon('greatclub', 'Greatclub', 'Push'),
  weapon('handaxe', 'Handaxe', 'Vex'),
  weapon('javelin', 'Javelin', 'Slow'),
  weapon('light-hammer', 'Light Hammer', 'Nick'),
  weapon('mace', 'Mace', 'Sap'),
  weapon('quarterstaff', 'Quarterstaff', 'Topple'),
  weapon('sickle', 'Sickle', 'Nick'),
  weapon('spear', 'Spear', 'Sap'),
  // Martial
  weapon('battleaxe', 'Battleaxe', 'Topple'),
  weapon('flail', 'Flail', 'Sap'),
  weapon('glaive', 'Glaive', 'Graze'),
  weapon('greataxe', 'Greataxe', 'Cleave'),
  weapon('greatsword', 'Greatsword', 'Graze'),
  weapon('halberd', 'Halberd', 'Cleave'),
  weapon('lance', 'Lance', 'Topple'),
  weapon('longsword', 'Longsword', 'Sap'),
  weapon('maul', 'Maul', 'Topple'),
  weapon('morningstar', 'Morningstar', 'Sap'),
  weapon('pike', 'Pike', 'Push'),
  weapon('rapier', 'Rapier', 'Vex'),
  weapon('scimitar', 'Scimitar', 'Nick'),
  weapon('shortsword', 'Shortsword', 'Vex'),
  weapon('trident', 'Trident', 'Topple'),
  weapon('warhammer', 'Warhammer', 'Push'),
  weapon('war-pick', 'War Pick', 'Sap'),
  weapon('whip', 'Whip', 'Slow'),
];
