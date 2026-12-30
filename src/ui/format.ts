import type { Character } from '../character/model';
import { isHomebrewId, type Homebrew, type HomebrewKind } from '../homebrew/model';
import { itemName } from '../homebrew/onSheet';
import type { Monster } from '../monsters/model';
import { pickedOptions } from '../rules/choices';
import type { ActiveChoice, Sheet, SheetFeature, TrackerNow } from '../rules/derive';
import type { Ability, Library, Option, Restored, Tracker } from '../rules/types';
import { couldNotOpen } from './heldHomebrew';

export const ABILITY_NAMES: [Ability, string][] = [
  ['str', 'Strength'],
  ['dex', 'Dexterity'],
  ['con', 'Constitution'],
  ['int', 'Intelligence'],
  ['wis', 'Wisdom'],
  ['cha', 'Charisma'],
];

export const displayName = (c: Character): string => c.name.trim() || 'Unnamed';

export const monsterName = (m: Monster): string => m.name.trim() || 'Unnamed monster';

export const KIND_NAMES: Record<HomebrewKind, string> = {
  species: 'Species',
  background: 'Background',
  class: 'Class',
  subclass: 'Subclass',
};

export const homebrewName = ({ kind, item }: Homebrew): string => itemName(kind, item.name);

/** When the character, monster or homebrew was last changed, as this device writes dates and times. */
export const lastChanged = ({ updatedAt }: { updatedAt: string }): string =>
  new Date(updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** "Level 5 Dwarf Barbarian". With commas where a name is missing, as what stands in for it is no name. */
export function summary(c: Character, { species, classes }: Library): string {
  const chosen = [[species, c.speciesId], [classes, c.classId]] as const;
  const names = chosen.map(([items, id]) => contentName(items, id)).filter((name) => name !== undefined);
  const known = chosen.every(([items, id]) => id === null || items.some((i) => i.id === id));
  return [`Level ${c.level}`, ...names].join(known ? ' ' : ', ');
}

/** What the armour worn costs him. */
export const armorCosts = ({ stealthDisadvantage, tooHeavy }: Sheet): string[] => [
  ...(stealthDisadvantage ? ['Disadvantage on Stealth'] : []),
  ...(tooHeavy ? [`needs Strength ${tooHeavy.strength}: speed ${signed(-tooHeavy.speedLost)} ft`] : []),
];

/**
 * A training list in words. An empty one is "None" when nothing can still fill it, and otherwise '', to be
 * filled in. A species, class, subclass or background still to choose can always add to it.
 */
export function trainingText(kind: 'weapons' | 'armor' | 'tools', sheet: Sheet): string {
  const items = sheet.proficiencies[kind];
  if (items.length > 0) return items.join(', ');
  const trains = (o: Option): boolean =>
    (o.choices ?? []).some((c) => c.options.some(trains)) ||
    (o.effects ?? []).some(
      (e) => e.kind === 'training' && (e.training[kind]?.length || (kind === 'armor' && e.training.shields)),
    );
  const toCome =
    sheet.holes.some((h) => ['species', 'class', 'background'].includes(h.id)) ||
    sheet.choices.some(
      ({ choice, chosen, count }) =>
        chosen.length < count &&
        (choice.kind === 'subclass' || (choice.kind === 'tool' && kind === 'tools') || choice.options.some(trains)),
    );
  return toCome ? '' : 'None';
}

/** A number, or a dash when it can't be worked out yet. */
export const shown = (n: number | string | null): string => (n === null ? '—' : String(n));

/** With its sign, as modifiers are written. */
export const signed = (n: number | null): string =>
  n === null ? '—' : n < 0 ? `−${-n}` : `+${n}`;

export const copiesOf = (id: string, picks: string[]): number => picks.filter((p) => p === id).length;

/** Whether it has picks left to make. Never for a choice he need not make. */
export const stillToChoose = ({ choice, chosen, count }: ActiveChoice): boolean => !choice.optional && chosen.length < count;

/** Why a list asks for fewer than it would, or for none. */
export function runsShortText({ choice, count, runsShort, elsewhere }: ActiveChoice): string | undefined {
  if (elsewhere) return 'You picked these elsewhere. Take one back there, and pick it here.';
  // A list with room for more than there are would only puzzle him.
  if (!runsShort || (choice.optional && count > 0)) return undefined;
  if (runsShort === 'had') return count === 0 ? 'You have all of these already.' : 'You have all the others already.';
  if (runsShort === 'locked') return count === 0 ? 'You can’t pick any of these yet.' : 'You can’t pick any of the others yet.';
  const what = choice.kind === 'expertise' ? 'skills' : choice.kind === 'spell' ? 'spells' : 'options';
  return `You have no ${count === 0 ? '' : 'other '}${what} for this.`;
}

/** Whether a choice has something to show among those made: a pick, or why there is nothing to pick. */
export const isSettled = ({ chosen, count }: ActiveChoice): boolean => chosen.length > 0 || count === 0;

/** Longer text is only under the feature, so that page 1 of the paper copy never runs over. */
const LONGEST_PICK_TEXT = 40;
export const LONGEST_EQUIPMENT = 300;

/** The picks of a choice in words, such as "Strength +2, Constitution +1". */
export function pickedText(active: ActiveChoice): string {
  const { choice, chosen } = active;
  const inWords = (o: Option) => {
    const copies = copiesOf(o.id, chosen);
    if (choice.kind === 'abilityBoost') return `${o.name} +${copies}`;
    // An equipment package is only called "A" or "B". One too long for a line is written out below.
    if (choice.kind === 'equipment') return o.text && o.text.length <= LONGEST_EQUIPMENT ? o.text : o.name;
    if (copies > 1) return `${o.name} ×${copies}`;
    // Needed in play, such as a weapon's mastery.
    return choice.kind === 'plain' && o.text && o.text.length <= LONGEST_PICK_TEXT ? `${o.name} (${o.text})` : o.name;
  };
  return pickedOptions(active).map(inWords).join(', ');
}

/** What each rest does to a tracker, such as "Long rest restores all.", and its own note. */
export function restNotes({ mode, shortRest, longRest, note: ownNote }: TrackerNow): string {
  const note = (rest: string, amount: number | 'all') => {
    if (amount === 0) return [];
    if (mode !== 'counter') return [`${rest} restores ${amount}.`];
    return [amount === 'all' ? `${rest} sets it to 0.` : `${rest} takes off ${amount}.`];
  };
  return [...note('Short rest', shortRest), ...note('Long rest', longRest), ...(ownNote ? [ownNote] : [])].join(' ');
}

/** What gives back a spell slot, or a casting without one. */
export function backAfter(shortRest: Restored, longRest: Restored): string {
  if (shortRest === 'all') return 'Back after a Short or Long Rest';
  if (shortRest === 0) return longRest === 0 ? '' : `${longRest === 'all' ? 'Back' : `${longRest} back`} after a Long Rest`;
  return `${shortRest} back after a Short Rest, ${longRest} after a Long Rest`;
}

/** Why an option that is unavailable at this character level can't be picked. */
export function whyOff(o: Option, { choice, chosen, elsewhere }: ActiveChoice, level: number): string {
  if (o.level !== undefined && o.level > level) return `From level ${o.level}`;
  if (o.needs !== undefined && !chosen.includes(o.needs)) {
    return `Needs ${choice.options.find((other) => other.id === o.needs)?.name ?? 'another option'}`;
  }
  return elsewhere?.includes(o.id) ? 'Picked elsewhere' : 'Already have this';
}

/** The most uses drawn as boxes to tick. */
const MOST_BOXES = 12;

/** Whether a tracker is boxes to tick. If not, it is a number. */
export const hasBoxes = ({ mode }: Pick<Tracker, 'mode'>, max: number | null): max is number =>
  mode !== 'counter' && max !== null && max <= MOST_BOXES;

/** A value from the class's table, such as "Rage Damage: +2". */
export const columnText = ({ name, value }: NonNullable<SheetFeature['column']>): string => `${name}: ${value}`;

/** What stands in for the name of a chosen item that is not in the library. */
export function missingName(id: string): string {
  if (!isHomebrewId(id)) return 'Not in this version';
  return couldNotOpen(id) ? "Couldn't be opened" : 'Not in the register any more';
}

/** The name of a chosen item, or undefined if none is chosen. */
export const contentName = (items: { id: string; name: string }[], id: string | null): string | undefined =>
  id === null ? undefined : (items.find((i) => i.id === id)?.name ?? missingName(id));
