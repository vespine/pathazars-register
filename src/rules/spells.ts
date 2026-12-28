// Which spells a choice offers, and the numbers for casting them.

import { amount, type Standing } from './amounts';
import { stepAt, type Ability, type FreeCasting, type Restored, type Spell, type Spellcasting, type SpellFilter } from './types';

/** A feature with spellcasting, on this character. */
export interface Caster {
  /** The feature's key. */
  key: string;
  itemId: string;
  sourceName: string;
  spellcasting: Spellcasting;
}

/** A feature, a picked option or a whole item, whose spells share an ability. */
export interface Place {
  id: string;
  /** The choice in it that leads to the spell. Missing when the place gives the spell itself. */
  choice?: string;
}

/** Where a spell or an ability comes from. */
export interface Origin {
  itemId: string;
  /** The name to show. */
  from: string;
  /** Innermost first. */
  places: Place[];
}

/** A spellcasting ability set in a place. null while it is still to choose. */
export interface AbilitySetting extends Place {
  ability: Ability | null;
}

/** A spell he has, before any numbers. */
export interface KnownSpell {
  key: string;
  spell: Spell;
  from: string;
  ability: Ability | null;
  always: boolean;
  free?: { key: string; casting: FreeCasting };
}

export interface SheetSpell {
  /** Unique on the sheet: the source's key and the spell's id. */
  key: string;
  spell: Spell;
  /** The feature or option it comes from. */
  from: string;
  /** null while its ability is still to choose. */
  ability: Ability | null;
  dc: number | null;
  attack: number | null;
  /** Given by an effect, so that it takes up no pick. */
  always: boolean;
  /** `max` is null while the ability score that it follows is missing. With no uses yet, there is no `free`. */
  free?: 'atWill' | { key: string; max: number | null; used: number; shortRest: Restored; longRest: Restored };
}

export interface SheetCasting {
  key: string;
  sourceName: string;
  ability: Ability;
  dc: number | null;
  attack: number | null;
  restore: 'short' | 'long';
  slots: { key: string; level: number; max: number; used: number }[];
}

const BASE_DC = 8;

/** The slots of each spell level at this character level, lowest first. */
const slotsAt = ({ slots }: Spellcasting, level: number) =>
  Object.entries(stepAt(slots, level) ?? {})
    .map(([spellLevel, max]) => ({ level: Number(spellLevel), max }))
    .filter(({ max }) => max > 0);

/** The highest spell level he has a slot for, or 0. */
export const highestSlot = (casters: Caster[], level: number): number =>
  Math.max(0, ...casters.flatMap((c) => slotsAt(c.spellcasting, level).map((s) => s.level)));

/** What a filter needs to know of the character. Spells go by id. */
export interface Reach {
  level: number;
  highestSlot: number;
  book: ReadonlySet<string>;
  known: ReadonlySet<string>;
}

/** The spells that a filter allows, in the library's order. */
export function allowedSpells(filter: SpellFilter, reach: Reach, spells: Spell[]): Spell[] {
  const { also, min, schools, ritual, among } = filter;
  const lists = stepAt(filter.lists, reach.level) ?? [];
  const max = filter.max === 'slots' ? reach.highestSlot : filter.max;
  return spells.filter(
    (s) =>
      s.level >= min &&
      s.level <= max &&
      (s.lists.some((list) => lists.includes(list)) || also?.includes(s.id)) &&
      (!schools || schools.includes(s.school)) &&
      (!ritual || s.ritual) &&
      (!among || reach[among].has(s.id)),
  );
}

/**
 * The ability set nearest to where the spell comes from, then that of the item's own spellcasting, then
 * the class's. An option's ability doesn't count for the other options of its choice.
 */
export function abilityFor(
  origin: Origin, settings: AbilitySetting[], casters: Caster[], classId: string | undefined,
): Ability | null {
  for (const { id, choice } of origin.places) {
    const here = settings.filter((s) => s.id === id && (choice === undefined || s.choice !== choice));
    const setting = here.find((s) => s.ability !== null) ?? here[0];
    if (setting) return setting.ability;
  }
  const caster = casters.find((c) => c.itemId === origin.itemId) ?? casters.find((c) => c.itemId === classId);
  return caster?.spellcasting.ability ?? null;
}

function castingNumbers(ability: Ability | null, { mods, proficiencyBonus }: Standing) {
  const mod = ability && mods[ability];
  if (mod === null) return { dc: null, attack: null };
  return { dc: BASE_DC + proficiencyBonus + mod, attack: proficiencyBonus + mod };
}

type Spent = Record<string, number>;
const spent = (used: Spent, key: string, max: number | null): number =>
  Math.min(Math.max(used[key] ?? 0, 0), max ?? Infinity);

export const castingsOf = (casters: Caster[], standing: Standing, used: Spent): SheetCasting[] =>
  casters.map(({ key, sourceName, spellcasting }) => ({
    key,
    sourceName,
    ability: spellcasting.ability,
    ...castingNumbers(spellcasting.ability, standing),
    restore: spellcasting.restore,
    slots: slotsAt(spellcasting, standing.level).map(({ level, max }) => {
      const slotKey = `${key}/slots-${level}`;
      return { key: slotKey, level, max, used: spent(used, slotKey, max) };
    }),
  }));

function freeCasting({ free }: KnownSpell, standing: Standing, used: Spent): SheetSpell['free'] {
  if (!free) return undefined;
  const { key, casting } = free;
  if (casting === 'atWill') return casting;
  const most = amount(casting.uses, standing);
  const max = most === null ? null : Math.max(most, 0);
  if (max === 0) return undefined;
  return { key, max, used: spent(used, key, max), shortRest: casting.shortRest, longRest: casting.longRest };
}

const inOrder = (a: Spell, b: Spell): number => a.level - b.level || a.name.localeCompare(b.name);

/** By level, then by name. */
export const spellsOf = (known: KnownSpell[], standing: Standing, used: Spent): SheetSpell[] =>
  [...known]
    .sort((a, b) => inOrder(a.spell, b.spell))
    .map((k) => {
      const { key, spell, from, ability, always } = k;
      const free = freeCasting(k, standing, used);
      return { key, spell, from, ability, ...castingNumbers(ability, standing), always, ...(free && { free }) };
    });

/** What the uses spent are after a rest, for the slots and free castings that it changes. */
export function restedSpells(
  { castings, spells }: { castings: SheetCasting[]; spells: SheetSpell[] }, rest: 'short' | 'long',
): Spent {
  const slots = castings
    .filter(({ restore }) => rest === 'long' || restore === 'short')
    .flatMap((c) => c.slots.map((s): [string, number] => [s.key, 0]));
  const free = spells.flatMap((s): [string, number][] => {
    if (!s.free || s.free === 'atWill') return [];
    return [[s.free.key, afterRest(s.free.used, rest === 'short' ? s.free.shortRest : s.free.longRest)]];
  });
  return Object.fromEntries([...slots, ...free]);
}

/** The uses still spent once a rest has given some back. */
export const afterRest = (used: number, restored: Restored): number =>
  restored === 'all' ? 0 : Math.max(0, used - restored);
