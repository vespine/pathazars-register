import type { Character } from '../../character/model';
import type { Library } from '../../rules/types';

export type ShadowId = 'warrior' | 'axe' | 'archer' | 'mage' | 'sneak' | 'musician' | 'traveller';

/** By the class's id. Any other class has the traveller, as does the Cleric. */
const BY_CLASS = new Map<string | null, ShadowId>([
  ['fighter', 'warrior'], ['paladin', 'warrior'],
  ['barbarian', 'axe'],
  ['ranger', 'archer'],
  ['wizard', 'mage'], ['sorcerer', 'mage'], ['warlock', 'mage'], ['druid', 'mage'],
  ['rogue', 'sneak'], ['monk', 'sneak'],
  ['bard', 'musician'],
]);

/** The figure that suits the character's class, or for a copied class, the one it came from. */
export function shadowFor({ classId }: Character, library: Library): ShadowId {
  const from = library.classes.find((c) => c.id === classId)?.subclassesFrom;
  return BY_CLASS.get(from ?? classId) ?? 'traveller';
}
