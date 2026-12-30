// Saved homebrew: one species, background, class or subclass in the same format as the built-in ones.
// parseHomebrew is the one gate for anything read from storage or a file.

import { isDate, isObject, isScore } from '../character/model';
import type {
  Ability,
  Amount,
  Armor,
  Background,
  ByLevel,
  Choice,
  ClassDef,
  ContentItem,
  Effect,
  Feature,
  FreeCasting,
  Option,
  Restored,
  School,
  Species,
  Spellcasting,
  SpellFilter,
  Subclass,
  Tracker,
  Training,
  When,
} from '../rules/types';

export type HomebrewKind = 'species' | 'background' | 'class' | 'subclass';

/**
 * `item.id` is always the same as `id`. `schemaVersion` is what `versionFor` gives for the item: every way
 * to make, change or read a record sets it.
 */
export type Homebrew = { schemaVersion: 1 | 2 | 3; id: string; createdAt: string; updatedAt: string } & (
  | { kind: 'species'; item: Species }
  | { kind: 'background'; item: Background }
  | { kind: 'class'; item: ClassDef }
  | { kind: 'subclass'; item: Subclass }
);

// The forms keep within these, so that a save is never refused.
export const LONGEST_NAME = 200;
export const LONGEST_TEXT = 20_000;
/** The most features in an item, options in a choice, or anything else in a list. */
export const LONGEST_LIST = 200;
export const HIGHEST_LEVEL = 20;
export const HIGHEST_SCORE = 30;
const HIGHEST_SPELL_LEVEL = 9;
export const BIGGEST_NUMBER = 999;
// The most in one item, all features and options together. The sheet works out and draws every one of
// these, so a file with many more would keep it from opening.
export const MOST_SPELLS_GIVEN = 500;
export const MOST_CASTINGS = 10;
export const MOST_SPELL_CHOICES = 200;

/** The prefix means a file can never pass its content off as built in. */
const HOMEBREW_ID = /^hb-[A-Za-z0-9-]+$/;
/** No `:` or `/`, which separate the ids in a character's keys. */
const INNER_ID = /^[A-Za-z0-9-]+$/;
const LEVEL = /^[1-9]\d?$/;

const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ARMOR: Armor['category'][] = ['light', 'medium', 'heavy'];
const KINDS: HomebrewKind[] = ['species', 'background', 'class', 'subclass'];
const EFFECT_KINDS: Effect['kind'][] = [
  'bonus', 'unarmoredAc', 'training', 'ability', 'spells', 'spellAbility', 'halfProficiency', 'ritualsFromBook', 'skillBonus', 'size',
];
const TARGETS: Extract<Effect, { kind: 'bonus' }>['target'][] = ['ac', 'speed', 'initiative', 'hpMax', 'hpPerLevel', 'saves'];
const WHENS: When[] = ['always', 'armored', 'unarmored', 'unarmoredNoShield', 'notHeavy'];
const CHOICE_KINDS: Choice['kind'][] = [
  'skill', 'expertise', 'abilityBoost', 'subclass', 'equipment', 'language', 'tool', 'spell', 'plain',
];
/** Of the lists above, those that came with version 2. */
const SINCE_2 = new Set<unknown>([
  'spells', 'spellAbility', 'halfProficiency', 'ritualsFromBook', 'skillBonus', 'size', 'saves', 'spell',
]);
const SCHOOLS: School[] = [
  'abjuration', 'conjuration', 'divination', 'enchantment', 'evocation', 'illusion', 'necromancy', 'transmutation',
];

export const isHomebrewId = (id: string): boolean => HOMEBREW_ID.test(id);

export const newHomebrewId = (): string => `hb-${crypto.randomUUID()}`;

/** For anything inside an item. Made once, so that a new name never loses what characters have picked. */
export const newInnerId = (): string => crypto.randomUUID();

const CHOICE_NOUNS: Record<Choice['kind'], string> = {
  abilityBoost: 'ability scores',
  skill: 'skills',
  equipment: 'starting equipment',
  tool: 'tool',
  language: 'languages',
  expertise: 'expertise',
  subclass: 'subclass',
  spell: 'spells',
  plain: 'choice',
};

/** What a choice that comes with an item is called, such as "Soldier ability scores". */
export const usualLabel = (itemName: string, kind: Choice['kind']): string =>
  `${itemName} ${CHOICE_NOUNS[kind]}`.slice(0, LONGEST_NAME);

/**
 * What the choice of a feature is called while its label is blank: as the feature. But a copied class has
 * the original's name in a feature such as "Rogue Subclass", and there the copy's own name counts.
 */
export const usualFeatureLabel = (featureName: string, kind: Choice['kind'], copyName: string | undefined): string =>
  copyName !== undefined && kind === 'subclass' && /\S subclass$/i.test(featureName) ? usualLabel(copyName, kind) : featureName;

/** The record with its item changed, as of now. Labels are as he typed them, or blank to follow a name. */
export const withItem = (h: Homebrew, item: ContentItem): Homebrew =>
  ({ ...h, schemaVersion: versionFor(h.kind, item), item, updatedAt: new Date().toISOString() }) as Homebrew;

function wrap(kind: HomebrewKind, id: string, item: ContentItem): Homebrew {
  const now = new Date().toISOString();
  return { schemaVersion: versionFor(kind, item), id, kind, item, createdAt: now, updatedAt: now } as Homebrew;
}

export function newHomebrew(kind: HomebrewKind): Homebrew {
  const id = newHomebrewId();
  const blank: ContentItem = { id, name: '', edition: '5.5e', source: 'homebrew', features: [], choices: [] };
  const rest = {
    species: { creatureType: 'Humanoid', size: 'Medium', speed: 30 },
    background: { skills: [], tools: [] },
    class: { hitDie: 8, fixedHp: 5, saves: [], weapons: [], armor: [], shields: false, tools: [] },
    subclass: { classId: '' },
  }[kind];
  return wrap(kind, id, { ...blank, ...rest });
}

/** 'Rogue Epic Boon' becomes 'Epic Boon', and 'Prepared Bard spells' 'Prepared spells'. */
function withoutItemName(label: string, itemName: string): string {
  const rest = ` ${label} `.replace(` ${itemName} `, ' ').trim();
  if (rest === label || !rest) return label;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/** A part named after its feature is left blank, to follow it. The original's own name goes from the rest. */
export function withoutRepeatedNames(f: Feature, itemName: string): Feature {
  const own = (name: string) => (name === f.name ? '' : name);
  /** Whether a blank label gives the usual one, for whichever name the copy has. */
  const follows = (c: Choice) =>
    c.label === usualLabel(itemName, c.kind) && usualFeatureLabel(f.name, c.kind, itemName) === c.label;
  const label = (c: Choice) => (follows(c) ? '' : own(withoutItemName(c.label, itemName)));
  return {
    ...f,
    ...(f.tracker && { tracker: { ...f.tracker, name: own(f.tracker.name) } }),
    ...(f.choices && { choices: f.choices.map((c) => ({ ...c, label: label(c) })) }),
    ...(f.column && { column: { ...f.column, name: own(f.column.name) } }),
  };
}

/** What goes after a name to tell two apart, with the name cut short if it must be. */
export const withSuffix = (name: string, suffix: string): string => name.slice(0, LONGEST_NAME - suffix.length) + suffix;

/** Inner ids are kept, so that a character moved to the copy could keep its picks. */
export function copyOf(kind: HomebrewKind, item: ContentItem): Homebrew {
  const id = newHomebrewId();
  const original = structuredClone(item);
  // In homebrew he may have typed the same names himself.
  if (item.source === 'srd') original.features = original.features.map((f) => withoutRepeatedNames(f, item.name));
  const copy: ContentItem & { subclassesFrom?: string } = {
    // "(copy)" alone is not a name.
    ...original,
    name: item.name.trim() ? withSuffix(item.name, ' (copy)') : item.name,
    id,
    source: 'homebrew',
  };
  // Left blank, a label follows the copy's own name.
  for (const c of copy.choices) if (c.label === usualLabel(item.name, c.kind)) c.label = '';
  if (kind === 'class') copy.subclassesFrom ??= item.id;
  return wrap(kind, id, copy);
}

type Parsed = { ok: true; value: Homebrew } | { ok: false; reason: 'invalid' | 'newer' };

/**
 * The lowest version that can hold everything the item uses. An older copy of the app then says that
 * it needs updating, and doesn't drop what it can't read.
 */
export function versionFor(kind: HomebrewKind, item: Homebrew['item'] | ContentItem): 1 | 2 | 3 {
  const reader = new Reader();
  reader.item(kind, item);
  return reader.version;
}

/** Checks untrusted data and builds fresh homebrew from the fields it knows. */
export function parseHomebrew(raw: unknown): Parsed {
  if (!isObject(raw)) return { ok: false, reason: 'invalid' };
  const { schemaVersion } = raw;
  // Checked first: a later version may have changed any other field.
  if (typeof schemaVersion === 'number' && Number.isInteger(schemaVersion) && schemaVersion > 3) {
    return { ok: false, reason: 'newer' };
  }
  const reader = new Reader();
  const value = reader.homebrew(raw);
  // A later version may be why the rest looks wrong, so it is the better explanation.
  if (reader.newer) return { ok: false, reason: 'newer' };
  if (reader.invalid) return { ok: false, reason: 'invalid' };
  return { ok: true, value };
}

/** Without the fields that are undefined. */
const present = <T extends object>(fields: T): T =>
  Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined)) as T;

/**
 * Each method checks one part and returns a fresh copy of it. One that fails notes why and returns
 * something harmless instead, so that all of the record is looked at. Nothing returned may be used
 * if `invalid` or `newer` is set.
 */
class Reader {
  invalid = false;
  /** It has a kind of thing that only a later version of the app can know. */
  newer = false;
  /** The lowest that can hold what has been read so far. */
  version: 1 | 2 | 3 = 1;
  private spellsGiven = 0;
  private castings = 0;
  private spellChoices = 0;

  private refuse<T>(instead: T): T {
    this.invalid = true;
    return instead;
  }

  private check<T>(ok: boolean, value: unknown, instead: T): T {
    return ok ? (value as T) : this.refuse(instead);
  }

  private object(raw: unknown): Record<string, unknown> {
    return isObject(raw) ? raw : this.refuse({});
  }

  private string(raw: unknown, longest: number): string {
    return this.check(typeof raw === 'string' && raw.length <= longest, raw, '');
  }
  private name = (raw: unknown): string => this.string(raw, LONGEST_NAME);
  private text = (raw: unknown): string => this.string(raw, LONGEST_TEXT);

  private id(raw: unknown, pattern = INNER_ID): string {
    return this.check(typeof raw === 'string' && raw.length <= LONGEST_NAME && pattern.test(raw), raw, '');
  }
  private innerId = (raw: unknown): string => this.id(raw);
  private ids = (raw: unknown): string[] => this.list(raw, this.innerId);

  /** Spells that it gives or names, which count towards the most there may be. */
  private spellIds = (raw: unknown): string[] => {
    const ids = this.ids(raw);
    this.spellsGiven += ids.length;
    return ids;
  };

  private boolean = (raw: unknown): boolean => this.check(typeof raw === 'boolean', raw, false);

  private whole(raw: unknown, least = -BIGGEST_NUMBER, most = BIGGEST_NUMBER): number {
    return this.check(Number.isInteger(raw) && (raw as number) >= least && (raw as number) <= most, raw, least);
  }

  private oneOf<T extends string>(raw: unknown, known: T[]): T {
    return this.check(known.includes(raw as T), raw, known[0]!);
  }

  /**
   * As `oneOf`, but for a list that later versions will add to. Amounts and tracker modes are not read
   * this way: adding one must raise `schemaVersion`, or older copies of the app will call good files damaged.
   * So must any new saved field, as `since2` does: this parser drops the fields it doesn't know, so an older
   * copy would save the record back without them.
   */
  private oneOfGrowing<T extends string>(raw: unknown, known: T[]): T {
    if (typeof raw === 'string' && !known.includes(raw as T)) {
      this.newer = true;
      return known[0]!;
    }
    if (SINCE_2.has(raw)) this.takes(2);
    return this.oneOf(raw, known);
  }

  private optional<T>(raw: unknown, read: (raw: unknown) => T): T | undefined {
    return raw === undefined ? undefined : read(raw);
  }

  /** An optional field that came with version 2. */
  private since2<T>(raw: unknown, read: (raw: unknown) => T): T | undefined {
    if (raw === undefined) return undefined;
    this.takes(2);
    return read(raw);
  }

  /** And one that came with version 3. */
  private since3<T>(raw: unknown, read: (raw: unknown) => T): T | undefined {
    if (raw === undefined) return undefined;
    this.takes(3);
    return read(raw);
  }

  private takes(version: 2 | 3): void {
    if (version > this.version) this.version = version;
  }

  /** A field that is either there or not. */
  private yes = (raw: unknown): true => this.check(raw === true, raw, true);

  private list<T>(raw: unknown, read: (raw: unknown) => T, most = LONGEST_LIST): T[] {
    if (!Array.isArray(raw) || raw.length > most) return this.refuse([]);
    // Array.from turns holes into undefined, which map() would otherwise skip.
    return Array.from(raw, (entry) => read(entry));
  }

  private unique(ids: string[]): void {
    if (new Set(ids).size !== ids.length) this.invalid = true;
  }

  private levels<T>(raw: unknown, read: (raw: unknown) => T, highest = HIGHEST_LEVEL): Record<number, T> {
    const entries = Object.entries(this.object(raw)).map(([key, value]): [string, T] => {
      if (!LEVEL.test(key) || Number(key) > highest) this.invalid = true;
      return [key, read(value)];
    });
    return Object.fromEntries(entries);
  }

  private byLevel(raw: unknown, least?: number): ByLevel {
    return this.levels(raw, (n) => this.whole(n, least));
  }

  private amount(raw: unknown, least?: number): Amount {
    if (typeof raw === 'number') return this.whole(raw, least);
    const fields = this.object(raw);
    // Exactly one form, so there is no doubt which was meant.
    switch (Object.keys(fields).sort().join()) {
      case 'byLevel':
        return { byLevel: this.byLevel(fields.byLevel, least) };
      case 'proficiencyBonus':
        return fields.proficiencyBonus === true ? { proficiencyBonus: true } : this.refuse(0);
      case 'ability,min':
        return { ability: this.oneOf(fields.ability, ABILITIES), min: this.whole(fields.min, least) };
      case 'perLevel':
        return { perLevel: this.whole(fields.perLevel, least) };
      default:
        return this.refuse(0);
    }
  }

  private training = (raw: unknown): Training => {
    const t = this.object(raw);
    const names = (field: unknown) => this.optional(field, (list) => this.list(list, this.name));
    return present({
      skills: this.optional(t.skills, (list) => this.list(list, this.innerId)),
      saves: this.optional(t.saves, this.abilities),
      weapons: names(t.weapons),
      armor: this.optional(t.armor, this.armor),
      shields: this.optional(t.shields, this.boolean),
      tools: names(t.tools),
      languages: names(t.languages),
    });
  };
  private abilities = (raw: unknown): Ability[] => this.list(raw, (a) => this.oneOf(a, ABILITIES));
  private armor = (raw: unknown): Armor['category'][] => this.list(raw, (a) => this.oneOf(a, ARMOR));

  private effect = (raw: unknown): Effect => {
    const e = this.object(raw);
    const kind = this.oneOfGrowing(e.kind, EFFECT_KINDS);
    switch (kind) {
      case 'bonus':
        return present({
          kind,
          target: this.oneOfGrowing(e.target, TARGETS),
          value: this.amount(e.value),
          when: this.optional(e.when, (when) => this.oneOfGrowing(when, WHENS)),
        });
      case 'unarmoredAc':
        return present({
          kind,
          abilities: this.abilities(e.abilities),
          base: this.optional(e.base, (n) => this.whole(n)),
          shield: this.optional(e.shield, this.boolean),
        });
      case 'training':
        return { kind, training: this.training(e.training) };
      case 'ability':
        return {
          kind,
          ability: this.oneOf(e.ability, ABILITIES),
          value: this.whole(e.value, 1),
          max: this.whole(e.max, 1, HIGHEST_SCORE),
        };
      case 'spells':
        return present({
          kind,
          spells: this.levels(e.spells, this.spellIds),
          free: this.optional(e.free, this.freeCasting),
          onlyFree: this.since3(e.onlyFree, this.yes),
          note: this.since3(e.note, this.name),
        });
      case 'spellAbility':
        return { kind, ability: this.oneOf(e.ability, ABILITIES) };
      case 'halfProficiency':
      case 'ritualsFromBook':
        return { kind };
      case 'skillBonus':
        return { kind, skills: this.ids(e.skills), value: this.amount(e.value) };
      case 'size':
        return { kind, size: this.name(e.size) };
    }
  };
  private effects = (raw: unknown): Effect[] => this.list(raw, this.effect);

  private restored = (n: unknown): Restored => (n === 'all' ? n : this.whole(n, 0));

  private freeCasting = (raw: unknown): FreeCasting => {
    if (raw === 'atWill') return raw;
    const f = this.object(raw);
    return { uses: this.amount(f.uses, 0), shortRest: this.restored(f.shortRest), longRest: this.restored(f.longRest) };
  };

  private spellcasting = (raw: unknown): Spellcasting => {
    const s = this.object(raw);
    this.castings++;
    return {
      ability: this.oneOf(s.ability, ABILITIES),
      slots: this.levels(s.slots, (row) => this.levels(row, (n) => this.whole(n, 0), HIGHEST_SPELL_LEVEL)),
      restore: this.oneOf(s.restore, ['short', 'long']),
    };
  };

  private spellFilter = (raw: unknown): SpellFilter => {
    const f = this.object(raw);
    const spellLevel = (n: unknown) => this.whole(n, 0, HIGHEST_SPELL_LEVEL);
    return present({
      lists: this.levels(f.lists, this.ids),
      also: this.optional(f.also, this.ids),
      min: spellLevel(f.min),
      max: f.max === 'slots' ? f.max : spellLevel(f.max),
      schools: this.optional(f.schools, (list) => this.list(list, (s) => this.oneOf(s, SCHOOLS))),
      ritual: this.optional(f.ritual, this.yes),
      time: this.optional(f.time, this.name),
      among: this.optional(f.among, (among) => this.oneOf(among, ['book', 'known'])),
    });
  };

  /** What a rest gives back of a tracker, which may grow with level. */
  private rest = (raw: unknown): Tracker['shortRest'] =>
    isObject(raw)
      ? { byLevel: this.since2(raw.byLevel, (steps) => this.levels(steps, this.restored)) ?? this.refuse({}) }
      : this.restored(raw);

  private trackerMax(raw: unknown): Tracker['max'] {
    if (raw === null || raw === 'proficiencyBonus') return raw;
    // Bare steps by level have only numbers for keys.
    if (isObject(raw) && Object.keys(raw).every((key) => LEVEL.test(key))) return this.byLevel(raw, 0);
    return this.amount(raw, 0);
  }

  private tracker = (raw: unknown): Tracker => {
    const t = this.object(raw);
    return present({
      id: this.id(t.id),
      name: this.name(t.name),
      mode: this.optional(t.mode, (mode) => this.oneOf(mode, ['uses', 'counter'])),
      max: this.trackerMax(t.max),
      shortRest: this.rest(t.shortRest),
      longRest: this.rest(t.longRest),
      note: this.since2(t.note, this.name),
    });
  };

  /** `nested` is for the choices of an option, whose own options can have none. */
  private choices(raw: unknown, nested = false, most?: number): Choice[] {
    const choices = this.list(
      raw,
      (entry): Choice => {
        const c = this.object(entry);
        const options = this.list(c.options, (o) => this.option(o, nested));
        this.unique(options.map((o) => o.id));
        if (c.kind === 'spell') this.spellChoices++;
        // Only version 2 can name the skills. The first release to read that version takes no notice of the
        // names and offers every skill, so this stops only the releases before it.
        if (c.kind === 'expertise' && options.length > 0) this.takes(2);
        return present({
          id: this.id(c.id),
          label: this.name(c.label),
          count: this.byLevel(c.count, 0),
          options,
          kind: this.oneOfGrowing(c.kind, CHOICE_KINDS),
          maxEach: this.optional(c.maxEach, (n) => this.whole(n, 1)),
          max: this.optional(c.max, (n) => this.whole(n, 1, HIGHEST_SCORE)),
          distinct: this.optional(c.distinct, this.name),
          spells: this.since2(c.spells, this.spellFilter),
          book: this.since2(c.book, this.yes),
          always: this.since2(c.always, this.yes),
          free: this.since2(c.free, this.freeCasting),
          optional: this.since2(c.optional, this.yes),
          note: this.since2(c.note, this.name),
        });
      },
      most,
    );
    this.unique(choices.map((c) => c.id));
    return choices;
  }

  private option(raw: unknown, nested: boolean): Option {
    const o = this.object(raw);
    return present({
      id: this.id(o.id),
      name: this.name(o.name),
      text: this.optional(o.text, this.text),
      level: this.since2(o.level, (n) => this.whole(n, 1, HIGHEST_LEVEL)),
      needs: this.since2(o.needs, this.innerId),
      repeat: this.since2(o.repeat, (n) => this.whole(n, 1)),
      effects: this.optional(o.effects, this.effects),
      // One level deep only.
      choices: this.optional(o.choices, (choices) => this.choices(choices, true, nested ? 0 : undefined)),
    });
  }

  private feature = (raw: unknown): Feature => {
    const f = this.object(raw);
    return present({
      id: this.id(f.id),
      name: this.name(f.name),
      level: this.whole(f.level, 1, HIGHEST_LEVEL),
      text: this.text(f.text),
      spellsToRead: this.since2(f.spellsToRead, this.spellIds),
      column: this.optional(f.column, (column) => {
        const { name, values } = this.object(column);
        return { name: this.name(name), values: this.levels(values, this.name) };
      }),
      effects: this.optional(f.effects, this.effects),
      spellcasting: this.since2(f.spellcasting, this.spellcasting),
      tracker: this.optional(f.tracker, this.tracker),
      choices: this.optional(f.choices, (choices) => this.choices(choices)),
    });
  };

  private content(i: Record<string, unknown>): ContentItem {
    const features = this.list(i.features, this.feature);
    const choices = this.choices(i.choices);
    this.unique(features.map((f) => f.id));
    // A character's keys hold the item's id and the choice's or tracker's, whichever feature has it.
    this.unique([...choices, ...features.flatMap((f) => f.choices ?? [])].map((c) => c.id));
    this.unique(features.flatMap((f) => (f.tracker ? [f.tracker.id] : [])));
    if (this.spellsGiven > MOST_SPELLS_GIVEN || this.castings > MOST_CASTINGS || this.spellChoices > MOST_SPELL_CHOICES) {
      this.invalid = true;
    }
    return present({
      id: this.id(i.id, HOMEBREW_ID),
      name: this.name(i.name),
      edition: this.oneOf(i.edition, ['5.5e', '2014']),
      source: 'homebrew',
      description: this.optional(i.description, this.text),
      features,
      choices,
    });
  }

  private species = (i: Record<string, unknown>): Species => ({
    ...this.content(i),
    creatureType: this.name(i.creatureType),
    size: this.name(i.size),
    speed: this.whole(i.speed, 0),
  });

  private background = (i: Record<string, unknown>): Background => ({
    ...this.content(i),
    skills: this.list(i.skills, this.innerId),
    tools: this.list(i.tools, this.name),
  });

  private classDef = (i: Record<string, unknown>): ClassDef =>
    present({
      ...this.content(i),
      hitDie: this.whole(i.hitDie, 1),
      fixedHp: this.whole(i.fixedHp, 0),
      saves: this.abilities(i.saves),
      weapons: this.list(i.weapons, this.name),
      armor: this.armor(i.armor),
      shields: this.boolean(i.shields),
      tools: this.list(i.tools, this.name),
      suggestedScores: this.optional(i.suggestedScores, this.scores),
      subclassesFrom: this.optional(i.subclassesFrom, this.innerId),
    });

  /** They are copied into a character, so they must be scores that a character can have. */
  private scores = (raw: unknown): Record<Ability, number> => {
    const s = this.object(raw);
    const score = (n: unknown): number => (isScore(n) ? n : this.refuse(1));
    return {
      str: score(s.str), dex: score(s.dex), con: score(s.con), int: score(s.int), wis: score(s.wis), cha: score(s.cha),
    };
  };

  private subclass = (i: Record<string, unknown>): Subclass => ({
    ...this.content(i),
    // Blank until he chooses the class.
    classId: i.classId === '' ? '' : this.id(i.classId),
  });

  item(kind: HomebrewKind, raw: unknown): ContentItem {
    const read = { species: this.species, background: this.background, class: this.classDef, subclass: this.subclass };
    return read[kind](this.object(raw));
  }

  homebrew(raw: Record<string, unknown>): Homebrew {
    const { schemaVersion, createdAt, updatedAt } = raw;
    if ((schemaVersion !== 1 && schemaVersion !== 2 && schemaVersion !== 3) || !isDate(createdAt) || !isDate(updatedAt)) this.invalid = true;
    const id = this.id(raw.id, HOMEBREW_ID);
    const kind = this.oneOfGrowing(raw.kind, KINDS);
    const item = this.item(kind, raw.item);
    if (item.id !== id) this.invalid = true;
    return { schemaVersion: this.version, id, kind, item, createdAt, updatedAt } as Homebrew;
  }
}
