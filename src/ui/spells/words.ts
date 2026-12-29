// How spells are put into words.

import type { ActiveChoice, SheetSpell } from '../../rules/derive';
import type { Ability, Spell } from '../../rules/types';
import { ABILITY_NAMES, shown, signed } from '../format';

export const levelName = (level: number): string => (level === 0 ? 'Cantrips' : `Level ${level}`);

export const abilityName = (ability: Ability): string => ABILITY_NAMES.find(([a]) => a === ability)![1];

/** "Level 2 Evocation", or "Evocation cantrip". */
export function kindOfSpell({ level, school }: Spell): string {
  const name = school[0]!.toUpperCase() + school.slice(1);
  return level === 0 ? `${name} cantrip` : `Level ${level} ${name}`;
}

/** Where a spell comes from, with its own numbers. */
export function originText({ from, ability, dc, attack }: SheetSpell): string {
  if (ability === null) return `From ${from}. Its ability is still to choose.`;
  return `From ${from}. ${abilityName(ability)}: save DC ${shown(dc)}, attack ${signed(attack)}.`;
}

/** How far a choice is. One he need not make has no total to reach. */
export function howMany({ choice, chosen, count }: ActiveChoice): string {
  // Its spells have run out: he has every one from elsewhere.
  if (count === 0) return 'You have all of these already';
  if (!choice.optional) return `${chosen.length} of ${count} chosen`;
  return chosen.length === 0 ? 'None yet' : `${chosen.length} chosen`;
}

/** Only the letters and digits of a name, without case or accents, and with "colour" as "color". */
const plain = (text: string): string =>
  text.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase().replace(/our/g, 'or');

/** Whether what he has typed so far is in the name, however either is spaced or spelt. */
export function nameHas(name: string, typed: string): boolean {
  const wanted = plain(typed);
  // "armou" is on its way to "armour".
  return plain(name).includes(wanted) || (wanted.endsWith('ou') && plain(name).includes(`${wanted.slice(0, -1)}r`));
}
