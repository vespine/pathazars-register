import type { Character } from '../character/model';
import type { ActiveChoice } from '../rules/derive';
import type { Ability, Option, Tracker } from '../rules/types';

export const ABILITY_NAMES: [Ability, string][] = [
  ['str', 'Strength'],
  ['dex', 'Dexterity'],
  ['con', 'Constitution'],
  ['int', 'Intelligence'],
  ['wis', 'Wisdom'],
  ['cha', 'Charisma'],
];

export const displayName = (c: Character): string => c.name.trim() || 'Unnamed';

/** When the character was last changed, as this device writes dates and times. */
export const lastChanged = (c: Character): string =>
  new Date(c.updatedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const STEALTH_NOTE = 'Disadvantage on Stealth';

/** A number, or a dash when it can't be worked out yet. */
export const shown = (n: number | string | null): string => (n === null ? '—' : String(n));

/** With its sign, as modifiers are written. */
export const signed = (n: number | null): string =>
  n === null ? '—' : n < 0 ? `−${-n}` : `+${n}`;

export const copiesOf = (id: string, picks: string[]): number => picks.filter((p) => p === id).length;

/** The picks of a choice in words, such as "Strength +2, Constitution +1". */
export function pickedText({ choice, chosen }: ActiveChoice): string {
  const inWords = (o: Option) => {
    if (choice.kind === 'abilityBoost') return `${o.name} +${copiesOf(o.id, chosen)}`;
    // An equipment package is only called "A" or "B".
    if (choice.kind === 'equipment') return o.text ?? o.name;
    // Needed in play, such as a weapon's mastery.
    return choice.kind === 'plain' && o.text ? `${o.name} (${o.text})` : o.name;
  };
  return choice.options.filter((o) => chosen.includes(o.id)).map(inWords).join(', ');
}

/** What gives a tracker's uses back, such as "Long rest restores all." */
export const restNotes = ({ shortRest, longRest }: Tracker): string =>
  [
    shortRest !== 0 && `Short rest restores ${shortRest}.`,
    longRest !== 0 && `Long rest restores ${longRest}.`,
  ]
    .filter(Boolean)
    .join(' ');

/** The name of a chosen item, or undefined if none is chosen. */
export const contentName = (items: { id: string; name: string }[], id: string | null): string | undefined =>
  id === null ? undefined : (items.find((i) => i.id === id)?.name ?? 'Not in this version');
