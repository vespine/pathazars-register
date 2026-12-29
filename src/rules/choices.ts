// Which choices are active, and which of the stored picks count.

import { idOf, isTakenBack, TAKEN_BACK, type Character } from '../character/model';
import {
  abilityFor,
  allowedSpells,
  highestSlot,
  inOrder,
  wholeItem,
  type AbilitySetting,
  type Caster,
  type FreeSource,
  type KnownSpell,
  type Origin,
} from './spells';
import { valueAt, type Ability, type Choice, type ContentItem, type Effect, type Feature, type FreeCasting, type Library, type Option, type Spell } from './types';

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
  /** How many to pick: no more than he can. */
  count: number;
  /**
   * Why, when the choice asks for more than that: he has the others already, he can't pick some of them yet,
   * or there are no others.
   */
  runsShort?: 'had' | 'locked' | 'none';
  /**
   * Options he picked in other choices that have something else to take in their place. Only when it takes
   * some of these to fill this one, and they are in its count.
   */
  elsewhere?: string[];
  /** The stored picks that count. */
  chosen: string[];
  /** Options already granted or taken elsewhere, or whose own conditions aren't met. */
  unavailable: string[];
  /** Where in the stored picks those are that fill its places, the ones he has taken back included. */
  held: number[];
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
  /** Set, both of them, once its picks are worked out. */
  chosen?: string[];
  held?: number[];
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

const featureSlots = (item: ContentItem, level: number): Slot[] =>
  activeFeatures(item, level).flatMap((f) =>
    slotsFrom(`${item.id}:`, f.choices ?? [], level, {
      origin: featureOrigin(item, f),
      featureKey: `${item.id}:${f.id}`,
    }),
  );

/** Whether it is a choice of a spellcasting ability. */
const setsAbility = ({ options }: Choice): boolean =>
  options.some((o) => o.effects?.some((e) => e.kind === 'spellAbility'));

function slotsOf(item: ContentItem, level: number): Slot[] {
  const own = (choices: Choice[]) =>
    slotsFrom(`${item.id}:`, choices, level, {
      origin: { itemId: item.id, from: item.name, places: [{ id: wholeItem(item.id) }] },
    });
  return [
    ...own(item.choices.filter((c) => !setsAbility(c))),
    ...featureSlots(item, level),
    // After the features, as it is about their spells.
    ...own(item.choices.filter(setsAbility)),
  ];
}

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

/** Before the name of a group, so that none can join those that have no name. */
const DISTINCT = 'distinct:';

/** The group of choices that never share an option, if it is in one. */
function groupOf({ kind, distinct, spells, book }: Choice): string | undefined {
  // Skills and tools share a group, as one choice may offer both.
  if (kind === 'skill' || kind === 'tool') return 'skill';
  if (kind === 'language' || kind === 'expertise') return kind;
  if (kind === 'spell' && book) return 'book';
  // Marking a spell he knows takes nothing.
  if (kind === 'spell' && spells?.among !== 'known') return 'spell';
  return distinct === undefined ? undefined : DISTINCT + distinct;
}

/** Tools go by name, as those granted have no id. No skill's id can be the same. */
const toolTag = (name: string): string => `tool:${name}`;

/** How a group remembers an option. Languages go by name too. */
function tagOf({ kind }: Choice, option: Option): string {
  if (kind === 'language') return option.name;
  if (kind === 'tool') return toolTag(option.name);
  // Of the skill choices, only one that offers tools has options with training of their own.
  const tool = kind === 'skill' && option.effects?.find((e) => e.kind === 'training')?.training.tools?.[0];
  return tool ? toolTag(tool) : option.id;
}

/** How many times one option may be picked. */
export const maxEach = ({ choice, count }: Pick<Slot, 'choice' | 'count'>, optionId?: string): number =>
  choice.kind === 'abilityBoost'
    ? (choice.maxEach ?? count)
    : (choice.options.find((o) => o.id === optionId)?.repeat ?? 1);

/** Whether an option's own conditions are met, going by what is picked beside it. */
const allows = (o: Option, level: number, chosen: string[]): boolean =>
  (o.level ?? 0) <= level && (o.needs === undefined || chosen.includes(o.needs));

/** Those that he can pick at this level, some of them only once he has picked others of these. */
function withinReach(options: Option[], level: number): Option[] {
  const ids = options.map((o) => o.id);
  const left = options.filter((o) => allows(o, level, ids));
  return left.length < options.length ? withinReach(left, level) : left;
}

/** How many of these can each have one of their own from what they could be swapped for. */
function mostPairs(swaps: string[][]): number {
  const takenBy = new Map<string, number>();
  const place = (i: number, tried: Set<string>): boolean =>
    swaps[i]!.some((r) => {
      if (tried.has(r)) return false;
      tried.add(r);
      const had = takenBy.get(r);
      if (had !== undefined && !place(had, tried)) return false;
      takenBy.set(r, i);
      return true;
    });
  return swaps.filter((_, i) => place(i, new Set())).length;
}

const copiesIn = (ids: string[], id: string): number => ids.filter((p) => p === id).length;

/** Those left once each of `gone` has been taken out, once for each time it is there. */
function without(ids: string[], gone: string[]): string[] {
  const left = [...gone];
  return ids.filter((id) => {
    const i = left.indexOf(id);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  });
}

/** The first `count` usable picks. Storage is left as it is, so nothing is lost. */
function countedPicks(c: Character, open: Slot, taken: string[] = []): { chosen: string[]; held: number[] } {
  const { key, choice, count } = open;
  const stored = c.choices[key] ?? [];
  const ids = stored.map(idOf);
  const offered = new Map(choice.options.map((o) => [o.id, o]));
  const blocked = new Set(taken);
  const possible = [...stored.keys()].filter((i) => {
    const o = offered.get(ids[i]!);
    return o !== undefined && !blocked.has(o.id) && (o.level ?? 0) <= c.level;
  });
  const needMet = (among: string[], id: string) => allows(offered.get(id)!, c.level, among);

  let held: number[] = [];
  const heldIds = () => held.map((i) => ids[i]!);
  const fits = (id: string) => held.length < count && copiesIn(heldIds(), id) < maxEach(open, id);
  const dropped = new Set<string>();
  for (;;) {
    held = [];
    for (const i of possible) if (!dropped.has(ids[i]!) && fits(ids[i]!)) held.push(i);
    const failed = heldIds().filter((id) => !needMet(heldIds(), id));
    if (failed.length === 0) break;
    // Their places go to the next picks, one of which may be what another needs.
    for (const id of failed) dropped.add(id);
  }
  // That one may have come since, and left room.
  for (let before = -1; before < held.length; ) {
    before = held.length;
    for (const i of possible) {
      if (!held.includes(i) && dropped.has(ids[i]!) && needMet(heldIds(), ids[i]!) && fits(ids[i]!)) held.push(i);
    }
  }

  // What needs one that he took back holds its place too, but doesn't count.
  let chosen = held.map((i) => stored[i]!).filter((entry) => !isTakenBack(entry));
  while (!chosen.every((id) => needMet(chosen, id))) chosen = chosen.filter((id) => needMet(chosen, id));
  return { chosen, held };
}

/**
 * What to store for a choice once these are chosen in it. Only what he takes back goes, and at this level
 * and above nothing steps into its place. Something new goes before the picks that don't count for now, so
 * that none of those ever comes back instead of it.
 */
export function editPicks(c: Character, active: ActiveChoice, chosen: string[]): string[] {
  const stored = c.choices[active.key] ?? [];
  const held = active.held.map((i) => stored[i]!);
  const others = stored.filter((_, i) => !active.held.includes(i));

  for (const id of without(active.chosen, chosen)) held[held.lastIndexOf(id)] = TAKEN_BACK + id;

  const optionOf = (entry: string) => active.choice.options.find((o) => o.id === idOf(entry));
  // Neither what he took back nor what needs it counts, but they fill places.
  const spare = (entry: string) => !chosen.includes(entry);
  const needed = (entry: string) => held.some((e) => spare(e) && optionOf(e)?.needs === idOf(entry));
  const added = without(chosen, active.chosen);
  for (const id of added) {
    // Its own old place, or else one that no other hangs on, rather what he took back than what waits.
    let at = held.indexOf(TAKEN_BACK + id);
    if (at < 0) at = held.findIndex((e) => isTakenBack(e) && !needed(e));
    if (at < 0) at = held.findIndex((e) => spare(e) && !needed(e));
    const [had] = held.splice(at < 0 ? held.length : at, 1, id);
    if (had !== undefined && !isTakenBack(had)) others.push(had);
    // It may have been one of those beyond the count.
    const copies = (entries: string[]) => copiesIn(entries.map(idOf), id);
    if (copies(held) + copies(others) > maxEach(active, id)) {
      const extra = others.map(idOf).lastIndexOf(id);
      if (extra >= 0) others.splice(extra, 1);
    }
  }
  // What he adds may be what others wait for, if there is room for them.
  for (let i = 0; added.length > 0 && i < others.length; i++) {
    const o = optionOf(others[i]!);
    const at = held.findIndex((e) => isTakenBack(e) && !needed(e));
    if (at < 0 || isTakenBack(others[i]!) || !o?.needs || !allows(o, c.level, held)) continue;
    [held[at]] = others.splice(i, 1);
    i = -1;
  }

  const picks = added.length > 0 ? [...held, ...others] : inPlace(stored, active.held, held);
  // With no others, there is nothing to hold back.
  return others.length > 0 ? picks : picks.filter((entry) => !isTakenBack(entry));
}

/**
 * What to store for a choice once he says that he wants none in it. The picks that don't count for now stay,
 * but for those that `isGone` says can't come back.
 */
export function clearPicks(c: Character, active: ActiveChoice, isGone: (id: string) => boolean): string[] {
  const { key, held } = active;
  const stored = c.choices[key] ?? [];
  const kept = [...stored.keys()].filter((i) => held.includes(i) || !isGone(idOf(stored[i]!)));
  const choices = { ...c.choices, [key]: kept.map((i) => stored[i]!) };
  return editPicks({ ...c, choices }, { ...active, held: held.map((i) => kept.indexOf(i)) }, []);
}

/** The entries with those at these places changed. */
function inPlace(entries: string[], places: number[], changed: string[]): string[] {
  const result = [...entries];
  places.forEach((place, i) => (result[place] = changed[i]!));
  return result;
}

/** Everything that gives effects, with where it is. */
interface Giver {
  origin: Origin;
  /** What the keys of its free castings start with. */
  prefix: string;
  effects: Effect[];
}

/** What `resolve` has worked out when only the spells are left. */
interface Picking {
  character: Character;
  library: Library;
  classId: string | undefined;
  casters: Caster[];
  givers: Giver[];
  slots: Slot[];
  /** What a group has taken so far, with these added. */
  take(group: string, tags?: string[]): Set<string>;
  /** Works out the picks of the open slots that this allows. */
  pickFrom(which: (choice: Choice) => boolean): void;
}

/** The spellcasting abilities that are set, and those still to choose. */
function abilitySettings({ givers, slots }: Picking): AbilitySetting[] {
  const set = givers.flatMap(({ origin, effects }) =>
    effects.flatMap((e) =>
      e.kind === 'spellAbility' ? origin.places.map((place) => ({ ...place, ability: e.ability })) : [],
    ),
  );
  const unset = slots
    .filter(({ choice, chosen }) => !chosen?.length && setsAbility(choice))
    .flatMap(({ origin }) => origin.places.map((place) => ({ ...place, ability: null })));
  return [...set, ...unset];
}

/**
 * Fills the spell choices from the library and works out their picks, once every other pick is made. A
 * spell goes to the first that has it, so the order is:
 * 1. The spellbook, as other choices may draw on it.
 * 2. What effects give, as that is never his to change.
 * 3. Picks that are always prepared, so that none of them wastes an ordinary pick.
 * 4. Ordinary picks.
 * 5. Marks on spells he knows, which need all of the above and take nothing.
 */
function pickSpells(p: Picking) {
  const { character: { level }, library, slots, take, pickFrom } = p;
  const byId = new Map(library.spells.map((s) => [s.id, s]));
  const settings = abilitySettings(p);
  const most = highestSlot(p.casters, level);
  const known = new Map<string, KnownSpell>();
  const freeSources: FreeSource[] = [];

  const learn = (key: string, spell: Spell, origin: Origin, always: boolean, freeKey: string, casting?: FreeCasting, note?: string) =>
    known.set(key, {
      key, spell, from: origin.from, ability: abilityFor(origin, settings, p.casters, p.classId), always,
      ...(casting && { free: { key: freeKey, casting, ...(note && { note }) } }),
    });

  /** The slots that this allows, with their picks. */
  const open = (which: (choice: Choice) => boolean): Slot[] => {
    const reach = { level, highestSlot: most, book: take('book'), known: take('spell') };
    const opened = slots.filter(({ choice, chosen }) => !chosen && choice.kind === 'spell' && which(choice));
    for (const s of opened) {
      const allowed = s.choice.spells ? allowedSpells(s.choice.spells, reach, library.spells) : [];
      s.choice = { ...s.choice, options: allowed.map(({ id, name }) => ({ id, name })) };
    }
    pickFrom((choice) => choice.kind === 'spell' && which(choice));
    return opened;
  };
  const learnFrom = (opened: Slot[]) => {
    for (const { key, choice, chosen = [], origin } of opened) {
      const { free } = choice;
      if (free) freeSources.push({ casting: free, owns: (used) => used.startsWith(`${key}/free-`) });
      for (const id of chosen) {
        learn(`${key}/${id}`, byId.get(id)!, origin, choice.always === true, `${key}/free-${id}`, free);
      }
    }
  };

  open(({ book }) => book === true);

  for (const { origin, prefix, effects } of p.givers) {
    for (const e of effects) {
      if (e.kind !== 'spells') continue;
      for (const [from, ids] of Object.entries(e.spells)) {
        for (const id of ids) {
          const freeKey = `${prefix}/free-${id}`;
          if (e.free) freeSources.push({ casting: e.free, owns: (used) => used === freeKey });
          const spell = byId.get(id);
          if (!spell || Number(from) > level) continue;
          const key = `${origin.places[0]!.id}/${id}`;
          // Given twice by the same thing, it is one spell, and the first free casting is kept.
          const had = known.get(key);
          if (had && (had.free || !e.free)) continue;
          // One he can only cast without a slot isn't prepared. He may want it for other castings.
          const always = (e.free !== 'atWill' && !e.onlyFree) || spell.level === 0 || had?.always === true;
          learn(key, spell, origin, always, freeKey, e.free, e.note);
          if (always) take('spell', [id]);
        }
      }
    }
  }

  learnFrom(open(({ always, spells }) => always === true && spells?.among !== 'known'));
  const always: ReadonlySet<string> = new Set(take('spell'));
  learnFrom(open(({ spells }) => spells?.among !== 'known'));
  open(() => true);

  const has = take('spell');
  const inBook = take('book');
  return {
    known: [...known.values()],
    /** Always his, so that no pick of them is needed. */
    always,
    book: library.spells.filter((s) => inBook.has(s.id) && !has.has(s.id)).sort(inOrder),
    freeSources,
  };
}

/** Whether some skill may still come of this choice, whichever option he picks. */
const mayTrain = ({ kind, options }: Choice): boolean =>
  options.length > 0 &&
  (kind === 'skill' ||
    kind === 'subclass' ||
    options.some(
      (o) => o.choices?.some(mayTrain) || o.effects?.some((e) => e.kind === 'training' && e.training.skills?.length),
    ));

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
    const [picked] = countedPicks(c, filled).chosen;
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
        origin: { itemId: 'common', from: choice.label, places: [{ id: wholeItem('common') }] },
      }),
    ),
  ];

  const sources = [species, cls, subclass, background].filter((item) => item !== undefined);
  const givers: Giver[] = sources.flatMap((item) =>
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
  // Of that, what isn't from a pick in the same group, so that he can't move it.
  const given = new Map<string, Set<string>>();
  // A feat of his background, say, is a feature with the same id as the option.
  const has = sources.flatMap((item) => activeFeatures(item, c.level).map((f) => f.id));
  const take = (group: string, tags: string[] = []) => {
    const all = taken.get(group) ?? new Set(group.startsWith(DISTINCT) ? has : []);
    tags.forEach((tag) => all.add(tag));
    taken.set(group, all);
    return all;
  };
  /** `own` is what the pick that gives it goes by, if it is in a group. */
  const give = (group: string, tags: string[] = [], own?: string) => {
    take(group, tags);
    given.set(group, new Set([...(given.get(group) ?? []), ...tags.filter((tag) => tag !== own)]));
  };
  const grant = (granted: Effect[], own?: string) => {
    for (const e of granted) {
      if (e.kind !== 'training') continue;
      give('skill', e.training.skills, own);
      give('skill', e.training.tools?.map(toolTag), own);
      give('language', e.training.languages, own);
    }
  };
  give('skill', background?.skills);
  give('skill', [...(cls?.tools ?? []), ...(background?.tools ?? [])].map(toolTag));
  give('language', lib.grantedLanguages);
  grant(effects);

  /** Works out the picks of the slots still open, in order, with the choices those picks open up. */
  const pickFrom = (which: (choice: Choice) => boolean) => {
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i]!;
      if (s.chosen || !which(s.choice)) continue;
      const group = groupOf(s.choice);
      const already = group === undefined ? undefined : take(group);
      const blocked = s.choice.options.filter((o) => already?.has(tagOf(s.choice, o))).map((o) => o.id);
      const { chosen, held } = countedPicks(c, s, blocked);
      s.chosen = chosen;
      s.held = held;
      const picked = pickedOptions({ choice: s.choice, chosen });
      if (group !== undefined) take(group, picked.map((o) => tagOf(s.choice, o)));
      for (const o of picked) {
        if (!o.effects) continue;
        givers.push({ origin: optionOrigin(s, o), prefix: s.key, effects: o.effects });
        effects.push(...o.effects);
        grant(o.effects, group === undefined || group.startsWith(DISTINCT) ? undefined : tagOf(s.choice, o));
      }
      slots.splice(i + 1, 0, ...nestedSlots(s, picked, c.level));
    }
  };

  // An option may grant a skill, a tool or a language, and expertise needs every skill. Tools come before
  // skills, as a choice of only tools has fewer others to turn to.
  pickFrom(({ kind }) => kind !== 'tool' && kind !== 'skill' && kind !== 'language' && kind !== 'expertise' && kind !== 'spell');
  pickFrom(({ kind }) => kind === 'tool');
  pickFrom(({ kind }) => kind !== 'expertise' && kind !== 'spell');
  const skills = take('skill');
  const proficient = lib.skills.filter((s) => skills.has(s.id)).map(({ id, name }) => ({ id, name }));
  for (const s of slots) {
    if (s.choice.kind !== 'expertise') continue;
    const named = s.choice.options.map((o) => o.id);
    s.choice = { ...s.choice, options: proficient.filter((o) => named.length === 0 || named.includes(o.id)) };
  }
  pickFrom(({ kind }) => kind !== 'spell');

  // Spells come last, as any option may give some, or a choice of them.
  const { known, always, book, freeSources } = pickSpells({
    character: c, library: lib, classId: cls?.id, casters, givers, slots, take, pickFrom,
  });

  /** What he has already of the options of a choice, but for its own picks. */
  const hadOf = ({ choice, chosen = [] }: Slot): Set<Option> => {
    const group = groupOf(choice);
    // One he only has prepared can still be made an always prepared one.
    const all = group === undefined ? undefined : choice.always && group === 'spell' ? always : take(group);
    return new Set(choice.options.filter((o) => !chosen.includes(o.id) && all?.has(tagOf(choice, o))));
  };

  /**
   * The options of a choice that he picked in another, each with what he could take there in its place. What he
   * could pick in this one as well is left out, as this one would lose as much as it got.
   */
  const movable = (slot: Slot, had: Set<Option>, canPick: Option[]): { id: string; swaps: string[] }[] => {
    const { key, choice } = slot;
    const group = groupOf(choice)!;
    const here = new Set(canPick.map((o) => tagOf(choice, o)));
    return withinReach([...canPick, ...had], c.level).filter((o) => had.has(o)).flatMap((o) => {
      const tag = tagOf(choice, o);
      if (given.get(group)?.has(tag)) return [];
      for (const other of slots) {
        if (other === slot || groupOf(other.choice) !== group) continue;
        const { chosen = [] } = other;
        const pick = pickedOptions({ choice: other.choice, chosen }).find((p) => tagOf(other.choice, p) === tag);
        if (!pick) continue;
        const rest = chosen.filter((id) => id !== pick.id);
        // This one may be part of that very pick, or the others of it may need that one.
        if (key.startsWith(`${other.key}/${pick.id}/`) || chosen.length - rest.length > 1) return [];
        if (pickedOptions({ choice: other.choice, chosen: rest }).some((p) => !allows(p, c.level, rest))) return [];
        const hadThere = hadOf(other);
        const swaps = other.choice.options
          .filter((r) => !chosen.includes(r.id) && !hadThere.has(r) && allows(r, c.level, rest))
          .map((r) => tagOf(other.choice, r))
          .filter((r) => !here.has(r));
        return swaps.length > 0 ? [{ id: o.id, swaps }] : [];
      }
      return [];
    });
  };

  /** With no more to pick than there are: what he has already may be all that a list offers. */
  const activate = (slot: Slot, skillsToCome: boolean): ActiveChoice => {
    const { key, choice, count: asked, featureKey, chosen = [], held = [] } = slot;
    const group = groupOf(choice);
    const others = choice.options.filter((o) => !chosen.includes(o.id));
    const had = hadOf(slot);
    const barred = others.filter((o) => had.has(o) || !allows(o, c.level, chosen));

    // These get longer with other choices, or with his first slot, so they still ask for all of it.
    const mayGrow =
      choice.kind === 'spell'
        ? choice.spells?.among !== undefined || choice.options.length === 0
        : choice.kind === 'expertise' && skillsToCome;
    const free = choice.options.filter((o) => !had.has(o));
    const canPick = withinReach(free, c.level);
    const most = canPick.reduce((sum, o) => sum + maxEach(slot, o.id), 0);
    const capped = group !== undefined && !mayGrow && most < asked;
    // One he need not make leaves no hole to fill.
    const elsewhere = capped && !choice.optional ? movable(slot, had, canPick) : [];
    const count = capped ? Math.min(asked, most + mostPairs(elsewhere.map((o) => o.swaps))) : asked;
    return {
      key,
      choice,
      count,
      chosen,
      unavailable: barred.map((o) => o.id),
      held,
      ...(count < asked && { runsShort: canPick.length < free.length ? 'locked' : had.size > 0 ? 'had' : 'none' }),
      ...(elsewhere.length > 0 && { elsewhere: elsewhere.map((o) => o.id) }),
      ...(featureKey === undefined ? {} : { featureKey }),
    };
  };
  // Expertise goes by whether the others are finished.
  const others = new Map(slots.filter((s) => s.choice.kind !== 'expertise').map((s) => [s, activate(s, false)]));
  const skillsToCome =
    !species || !cls || !background ||
    [...others.values()].some((a) => !a.choice.optional && a.chosen.length < a.count && mayTrain(a.choice));
  const choices = slots.map((s) => others.get(s) ?? activate(s, skillsToCome));

  return { species, cls, background, sources, choices, skills, effects, casters, known, book, freeSources };
}
