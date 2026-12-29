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

/** The place of what an item offers itself, and not through one of its features. */
export const wholeItem = (itemId: string): string => `${itemId}:`;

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
  free?: { key: string; casting: FreeCasting; note?: string };
}

/** Something on the sheet that gives free castings, though perhaps none of them yet. */
export interface FreeSource {
  casting: FreeCasting;
  /** Whether these uses, by their key, are of its castings. */
  owns(key: string): boolean;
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
  /** Always prepared, so that it takes up no ordinary pick. */
  always: boolean;
  /** `max` is null while the ability score that it follows is missing. With no uses yet, there is no `free`. */
  free?: 'atWill' | { key: string; max: number | null; used: number; shortRest: Restored; longRest: Restored };
  /** What limits that, such as "Only on yourself." */
  freeNote?: string;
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
  const { also, min, schools, ritual, time, among } = filter;
  const lists = stepAt(filter.lists, reach.level) ?? [];
  const max = filter.max === 'slots' ? reach.highestSlot : filter.max;
  return spells.filter(
    (s) =>
      s.level >= min &&
      s.level <= max &&
      (s.lists.some((list) => lists.includes(list)) || also?.includes(s.id)) &&
      (!schools || schools.includes(s.school)) &&
      (!ritual || s.ritual) &&
      (time === undefined || s.time === time) &&
      (!among || reach[among].has(s.id)),
  );
}

/**
 * The ability set nearest to where the spell comes from, up to one set for the whole item, then that of the
 * item's own spellcasting, then the class's. An option's ability doesn't count for the other options of its choice.
 */
export function abilityFor(
  origin: Origin, settings: AbilitySetting[], casters: Caster[], classId: string | undefined,
): Ability | null {
  const places: Place[] = [...origin.places, { id: wholeItem(origin.itemId) }];
  for (const { id, choice } of places) {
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

export const inOrder = (a: Spell, b: Spell): number => a.level - b.level || a.name.localeCompare(b.name);

/** By level, then by name. */
export const spellsOf = (known: KnownSpell[], standing: Standing, used: Spent): SheetSpell[] =>
  [...known]
    .sort((a, b) => inOrder(a.spell, b.spell))
    .map((k) => {
      const { key, spell, from, ability, always } = k;
      const free = freeCasting(k, standing, used);
      return { key, spell, from, ability, ...castingNumbers(ability, standing), always, ...(free && { free, ...(k.free?.note && { freeNote: k.free.note }) }) };
    });

/** The keys of slots and free castings end in these. Neither a tracker's id nor a choice's can hold a `/`. */
const SPELL_USES = /\/(slots|free)-[^/]+$/;

interface Resting {
  castings: SheetCasting[];
  spells: SheetSpell[];
  freeSources: FreeSource[];
  /** The ids of his species, class and so on. */
  itemIds: string[];
}

/**
 * The uses that a rest changes, of slots and free castings. Those he spent and has no more, such as
 * slots of a level he has gone down from, are cleared too if the rest would restore all of them.
 */
export function restedSpells(used: Spent, rest: 'short' | 'long', r: Resting): Spent {
  const changed: [string, number][] = [];
  for (const key of Object.keys(used).filter((k) => SPELL_USES.test(k))) {
    const free = r.spells.map((s) => s.free).find((f) => typeof f === 'object' && f.key === key);
    if (typeof free === 'object') {
      const restored = rest === 'short' ? free.shortRest : free.longRest;
      if (restored !== 0) changed.push([key, afterRest(free.used, restored)]);
      continue;
    }
    const cleared =
      rest === 'long'
        ? r.itemIds.some((id) => key.startsWith(`${id}:`))
        : r.castings.some((c) => c.restore === 'short' && key.startsWith(`${c.key}/slots-`)) ||
          r.freeSources.some(({ casting, owns }) => casting !== 'atWill' && casting.shortRest === 'all' && owns(key));
    if (cleared) changed.push([key, 0]);
  }
  return Object.fromEntries(changed);
}

/** The uses still spent once a rest has given some back. */
export const afterRest = (used: number, restored: Restored): number =>
  restored === 'all' ? 0 : Math.max(0, used - restored);
