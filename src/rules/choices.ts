// Which choices are active, and which of the stored picks count.

import type { Character } from '../character/model';
import {
  abilityFor,
  allowedSpells,
  highestSlot,
  type AbilitySetting,
  type Caster,
  type KnownSpell,
  type Origin,
} from './spells';
import { valueAt, type Ability, type Choice, type ContentItem, type Effect, type Feature, type Library, type Option, type Spell } from './types';

/** An ability whose score is already at, or above, the highest that a boost can raise it to. */
export interface Topped {
  ability: Ability;
  /** As it is on the sheet. */
  score: number;
  /** One of this choice's own picks does nothing. */
  wasted: boolean;
}

export interface ActiveChoice {
  key: string;
  choice: Choice;
  count: number;
  /** The stored picks that count. */
  chosen: string[];
  /** Options already granted or taken elsewhere, or whose own conditions aren't met. */
  unavailable: string[];
  /** The key of the feature that offers it, unless it comes with the content item itself. */
  featureKey?: string;
  /** abilityBoost only, and set by `derive`: the scores it can't raise any further, if there are any. */
  topped?: Topped[];
}

/** In level order; features of one level keep the order they are listed in. */
export const activeFeatures = (item: ContentItem, level: number): Feature[] =>
  item.features.filter((f) => f.level <= level).sort((a, b) => a.level - b.level);

interface Slot {
  key: string;
  choice: Choice;
  count: number;
  /** What its picks come from. */
  origin: Origin;
  featureKey?: string;
  /** Belongs to an option of another choice. */
  nested?: true;
  /** Set once its picks are worked out. */
  chosen?: string[];
}

/** What offers some choices: an item, a feature or a picked option. */
type Offerer = Omit<Slot, 'key' | 'choice' | 'count'>;

function slotsFrom(prefix: string, choices: Choice[], level: number, offerer: Offerer): Slot[] {
  const [place, ...outer] = offerer.origin.places;
  return choices
    .map((choice) => {
      const key = `${prefix}${choice.id}`;
      const origin = { ...offerer.origin, places: [{ id: place!.id, choice: key }, ...outer] };
      return { ...offerer, key, choice, count: valueAt(choice.count, level), origin };
    })
    .filter((s) => s.count > 0);
}

const featureOrigin = (item: ContentItem, f: Feature): Origin => ({
  itemId: item.id,
  from: f.name,
  places: [{ id: `${item.id}:${f.id}` }],
});

const slotsOf = (item: ContentItem, level: number): Slot[] => [
  ...slotsFrom(`${item.id}:`, item.choices, level, {
    origin: { itemId: item.id, from: item.name, places: [{ id: `${item.id}:` }] },
  }),
  ...activeFeatures(item, level).flatMap((f) =>
    slotsFrom(`${item.id}:`, f.choices ?? [], level, {
      origin: featureOrigin(item, f),
      featureKey: `${item.id}:${f.id}`,
    }),
  ),
];

/** The chosen options, in the order they are offered; a boost picked twice is there once. */
export const pickedOptions = ({ choice, chosen }: Pick<ActiveChoice, 'choice' | 'chosen'>): Option[] =>
  choice.options.filter((o) => chosen.includes(o.id));

const optionOrigin = ({ key, origin }: Slot, o: Option): Origin => ({
  ...origin,
  from: o.name,
  places: [{ id: `${key}/${o.id}` }, ...origin.places],
});

/** The choices of a slot's chosen options. Those of a nested slot are ignored: one level deep only. */
const nestedSlots = (s: Slot, picked: Option[], level: number): Slot[] =>
  s.nested
    ? []
    : picked.flatMap((o) => {
        const times = s.chosen!.filter((id) => id === o.id).length;
        return slotsFrom(`${s.key}/${o.id}/`, o.choices ?? [], level, {
          origin: optionOrigin(s, o),
          nested: true,
          ...(s.featureKey === undefined ? {} : { featureKey: s.featureKey }),
        }).map((slot) => ({ ...slot, count: slot.count * times }));
      });

/** The group of choices that never share an option, if it is in one. */
function groupOf({ kind, distinct, spells, book }: Choice): string | undefined {
  if (kind === 'skill' || kind === 'language' || kind === 'expertise') return kind;
  if (kind === 'spell' && book) return 'book';
  // Marking a spell he knows takes nothing.
  if (kind === 'spell' && spells?.among !== 'known') return 'spell';
  // Prefixed, so that no name can join the groups above.
  return distinct === undefined ? undefined : `distinct:${distinct}`;
}

/** How a group remembers an option. Languages go by name, as those granted have no id. */
const tagOf = (choice: Choice, option: Option): string => (choice.kind === 'language' ? option.name : option.id);

/** How many times one option may be picked. */
export const maxEach = ({ choice, count }: Pick<Slot, 'choice' | 'count'>, optionId?: string): number =>
  choice.kind === 'abilityBoost'
    ? (choice.maxEach ?? count)
    : (choice.options.find((o) => o.id === optionId)?.repeat ?? 1);

/** Whether an option's own conditions are met, going by what is picked beside it. */
const allows = (o: Option, level: number, chosen: string[]): boolean =>
  (o.level ?? 0) <= level && (o.needs === undefined || chosen.includes(o.needs));

/** The first `count` usable picks. Storage is left as it is, so nothing is lost. */
function countedPicks(c: Character, open: Slot, taken: string[] = []): string[] {
  const { key, choice, count } = open;
  const offered = new Map(choice.options.map((o) => [o.id, o]));
  const blocked = new Set(taken);
  let usable = (c.choices[key] ?? []).filter((id) => offered.has(id) && !blocked.has(id));
  for (;;) {
    const chosen: string[] = [];
    for (const id of usable) {
      if (chosen.length === count) break;
      const repeats = chosen.filter((p) => p === id).length;
      if (repeats < maxEach(open, id)) chosen.push(id);
    }
    const failed = chosen.filter((id) => !allows(offered.get(id)!, c.level, chosen));
    if (failed.length === 0) return chosen;
    // Their places go to the next picks, one of which may be what another needs.
    usable = usable.filter((id) => !failed.includes(id));
  }
}

/** The stored picks left out only because the level's count is already met. */
export function hiddenPicks(stored: string[], { chosen, count }: ActiveChoice): string[] {
  if (chosen.length < count) return [];
  let counted = 0;
  const end = stored.findIndex((id) => id === chosen[counted] && ++counted === count);
  return stored.slice(end + 1);
}

/**
 * What to store for a changed choice. Hidden picks follow a full list, so a higher level brings them
 * back. After an unfinished one they would step into the gap, so they are left out.
 */
export function withHidden(chosen: string[], hidden: string[], active: ActiveChoice): string[] {
  const result = [...chosen];
  if (chosen.length < active.count) return result;
  for (const id of hidden) {
    if (result.filter((r) => r === id).length < maxEach(active, id)) result.push(id);
  }
  return result;
}

/** The character's content, in the order it grants things, and the choices that go with it. */
export function resolve(c: Character, lib: Library) {
  const species = lib.species.find((s) => s.id === c.speciesId);
  const cls = lib.classes.find((k) => k.id === c.classId);
  const background = lib.backgrounds.find((b) => b.id === c.backgroundId);

  // A subclass choice has no options of its own, and its pick brings in more content.
  let subclass: Library['subclasses'][number] | undefined;
  const classSlots = (cls ? slotsOf(cls, c.level) : []).map((s) => {
    if (s.choice.kind !== 'subclass') return s;
    const offered = lib.subclasses.filter(
      ({ classId }) => classId === cls?.id || classId === cls?.subclassesFrom,
    );
    const options = offered.map(({ id, name }) => ({ id, name }));
    const filled = { ...s, choice: { ...s.choice, options } };
    const [picked] = countedPicks(c, filled);
    subclass ??= offered.find((sub) => sub.id === picked);
    return filled;
  });

  const slots: Slot[] = [
    ...(species ? slotsOf(species, c.level) : []),
    ...classSlots,
    ...(subclass ? slotsOf(subclass, c.level) : []),
    ...(background ? slotsOf(background, c.level) : []),
    ...lib.common.flatMap((choice) =>
      slotsFrom('common:', [choice], c.level, {
        origin: { itemId: 'common', from: choice.label, places: [{ id: 'common:' }] },
      }),
    ),
  ];

  const sources = [species, cls, subclass, background].filter((item) => item !== undefined);
  /** Everything that gives effects, with where it is. `prefix` starts the keys of its free castings. */
  const givers = sources.flatMap((item) =>
    activeFeatures(item, c.level).map((f) => ({ origin: featureOrigin(item, f), prefix: `${item.id}:${f.id}`, effects: f.effects ?? [] })),
  );
  const effects = givers.flatMap((g) => g.effects);
  const casters: Caster[] = sources.flatMap((item) =>
    activeFeatures(item, c.level).flatMap(({ id, spellcasting }) =>
      spellcasting ? [{ key: `${item.id}:${id}`, itemId: item.id, sourceName: item.name, spellcasting }] : [],
    ),
  );

  // What each group of choices has taken so far. Anything granted comes before any pick.
  const taken = new Map<string, Set<string>>();
  const take = (group: string, tags: string[] = []) => {
    const all = taken.get(group) ?? new Set();
    tags.forEach((tag) => all.add(tag));
    taken.set(group, all);
    return all;
  };
  const grant = (granted: Effect[]) => {
    for (const e of granted) {
      if (e.kind !== 'training') continue;
      take('skill', e.training.skills);
      take('language', e.training.languages);
    }
  };
  take('skill', background?.skills);
  take('language', lib.grantedLanguages);
  grant(effects);

  /** Works out the picks of the slots still open, in order, with the choices those picks open up. */
  const pickFrom = (which: (choice: Choice) => boolean) => {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      if (s.chosen || !which(s.choice)) continue;
      const group = groupOf(s.choice);
      const already = group === undefined ? undefined : take(group);
      const blocked = s.choice.options.filter((o) => already?.has(tagOf(s.choice, o))).map((o) => o.id);
      s.chosen = countedPicks(c, s, blocked);
      const picked = pickedOptions({ choice: s.choice, chosen: s.chosen });
      if (group !== undefined) take(group, picked.map((o) => tagOf(s.choice, o)));
      for (const o of picked) {
        if (!o.effects) continue;
        givers.push({ origin: optionOrigin(s, o), prefix: s.key, effects: o.effects });
        effects.push(...o.effects);
        grant(o.effects);
      }
      slots.splice(i + 1, 0, ...nestedSlots(s, picked, c.level));
    }
  };

  /** Fills the spell choices from the library. Every other pick must have been made. */
  function pickSpells(): { known: KnownSpell[]; book: Spell[] } {
    const byId = new Map(lib.spells.map((s) => [s.id, s]));
    const most = highestSlot(casters, c.level);
    const open = (which: (choice: Choice) => boolean) => {
      const reach = { level: c.level, highestSlot: most, book: take('book'), known: take('spell') };
      const now = slots.filter(({ choice, chosen }) => !chosen && choice.kind === 'spell' && which(choice));
      for (const s of now) {
        const allowed = s.choice.spells ? allowedSpells(s.choice.spells, reach, lib.spells) : [];
        s.choice = { ...s.choice, options: allowed.map(({ id, name }) => ({ id, name })) };
      }
      pickFrom((choice) => choice.kind === 'spell' && which(choice));
    };

    const settings: AbilitySetting[] = givers.flatMap(({ origin, effects }) =>
      effects.flatMap((e) =>
        e.kind === 'spellAbility' ? origin.places.map((place) => ({ ...place, ability: e.ability })) : [],
      ),
    );
    for (const { choice, chosen, origin } of slots) {
      const asks = choice.options.some((o) => o.effects?.some((e) => e.kind === 'spellAbility'));
      if (asks && !chosen?.length) settings.push(...origin.places.map((place) => ({ ...place, ability: null })));
    }
    const ability = (origin: Origin) => abilityFor(origin, settings, casters, cls?.id);

    open((choice) => choice.book === true);

    const known = new Map<string, KnownSpell>();
    for (const { origin, prefix, effects } of givers) {
      for (const e of effects) {
        if (e.kind !== 'spells') continue;
        const ids = Object.entries(e.spells).flatMap(([level, given]) => (Number(level) <= c.level ? given : []));
        for (const spell of ids.flatMap((id) => byId.get(id) ?? [])) {
          const key = `${origin.places[0]!.id}/${spell.id}`;
          // Given twice by the same thing, it is one spell, and the first free casting is kept.
          const had = known.get(key);
          if (had && (had.free || !e.free)) continue;
          known.set(key, {
            key, spell, from: origin.from, ability: ability(origin), always: true,
            ...(e.free && { free: { key: `${prefix}/free-${spell.id}`, casting: e.free } }),
          });
          take('spell', [spell.id]);
        }
      }
    }

    open((choice) => !choice.book && choice.spells?.among !== 'known');
    for (const { key, choice, chosen = [], origin } of slots) {
      if (groupOf(choice) !== 'spell') continue;
      for (const id of chosen) {
        known.set(`${key}/${id}`, {
          key: `${key}/${id}`, spell: byId.get(id)!, from: origin.from, ability: ability(origin), always: false,
          ...(choice.free && { free: { key: `${key}/free-${id}`, casting: choice.free } }),
        });
      }
    }
    open((choice) => !choice.book);

    const has = take('spell');
    return { known: [...known.values()], book: lib.spells.filter((s) => take('book').has(s.id) && !has.has(s.id)) };
  }

  // An option may grant a skill or a language, and expertise needs every skill.
  pickFrom(({ kind }) => kind !== 'skill' && kind !== 'language' && kind !== 'expertise' && kind !== 'spell');
  pickFrom(({ kind }) => kind !== 'expertise' && kind !== 'spell');
  const skills = take('skill');
  const proficient = lib.skills.filter((s) => skills.has(s.id)).map(({ id, name }) => ({ id, name }));
  for (const s of slots) {
    if (s.choice.kind === 'expertise') s.choice = { ...s.choice, options: proficient };
  }
  pickFrom(({ kind }) => kind !== 'spell');

  // Spells come last, as any option may give some, or a choice of them.
  const { known, book } = pickSpells();

  const choices: ActiveChoice[] = slots.map(({ key, choice, count, featureKey, chosen = [] }) => {
    const group = groupOf(choice);
    const all = group === undefined ? undefined : take(group);
    const barred = (o: Option) =>
      !chosen.includes(o.id) && (all?.has(tagOf(choice, o)) || !allows(o, c.level, chosen));
    return {
      key,
      choice,
      count,
      chosen,
      unavailable: choice.options.filter(barred).map((o) => o.id),
      ...(featureKey === undefined ? {} : { featureKey }),
    };
  });

  return { species, cls, background, sources, choices, skills, effects, casters, known, book };
}
