import { expect, test } from 'vitest';
import { weaponOptions, type Weapon } from './weapons';

const named = (keep: (w: Weapon) => boolean) => weaponOptions(keep).map((o) => o.name);

// The Weapons table: Simple Melee, Simple Ranged, Martial Melee, then Martial Ranged.
test('has all 38 weapons of the table, in its order', () => {
  expect(weaponOptions(() => true).map((o) => `${o.name}: ${o.text!.replace('Mastery: ', '')}`)).toEqual([
    'Club: Slow', 'Dagger: Nick', 'Greatclub: Push', 'Handaxe: Vex', 'Javelin: Slow', 'Light Hammer: Nick',
    'Mace: Sap', 'Quarterstaff: Topple', 'Sickle: Nick', 'Spear: Sap',
    'Dart: Vex', 'Light Crossbow: Slow', 'Shortbow: Vex', 'Sling: Slow',
    'Battleaxe: Topple', 'Flail: Sap', 'Glaive: Graze', 'Greataxe: Cleave', 'Greatsword: Graze',
    'Halberd: Cleave', 'Lance: Topple', 'Longsword: Sap', 'Maul: Topple', 'Morningstar: Sap', 'Pike: Push',
    'Rapier: Vex', 'Scimitar: Nick', 'Shortsword: Vex', 'Trident: Topple', 'Warhammer: Push',
    'War Pick: Sap', 'Whip: Slow',
    'Blowgun: Vex', 'Hand Crossbow: Vex', 'Heavy Crossbow: Push', 'Longbow: Slow', 'Musket: Slow',
    'Pistol: Vex',
  ]);
});

test('knows which are Simple, Ranged, Finesse and Light', () => {
  expect(named((w) => w.category === 'simple')).toHaveLength(14);
  expect(named((w) => w.ranged)).toEqual([
    'Dart', 'Light Crossbow', 'Shortbow', 'Sling',
    'Blowgun', 'Hand Crossbow', 'Heavy Crossbow', 'Longbow', 'Musket', 'Pistol',
  ]);
  expect(named((w) => w.finesse)).toEqual(['Dagger', 'Dart', 'Rapier', 'Scimitar', 'Shortsword', 'Whip']);
  expect(named((w) => w.light)).toEqual([
    'Club', 'Dagger', 'Handaxe', 'Light Hammer', 'Sickle', 'Scimitar', 'Shortsword', 'Hand Crossbow',
  ]);
});
