// The content format shared by the built-in SRD data and, later, homebrew.

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type Edition = '5.5e' | '2014';

/** Steps by level: {1: 2, 3: 3} is 2, then 3 from level 3. */
export type ByLevel = Record<number, number>;

/** The latest step reached, or undefined before the first. */
export function stepAt<T>(table: Record<number, T>, level: number): T | undefined {
  let value: T | undefined;
  // Integer keys are always listed in ascending order.
  for (const [from, step] of Object.entries(table)) {
    if (Number(from) <= level) value = step;
  }
  return value;
}

/** The value of the latest step reached; 0 before the first. */
export const valueAt = (table: ByLevel, level: number): number => stepAt(table, level) ?? 0;

/** A fixed number, steps by level, or one that follows the character. */
export type Amount =
  | number
  | { byLevel: ByLevel }
  | { proficiencyBonus: true }
  /** The ability's modifier, but never less than `min`. */
  | { ability: Ability; min: number }
  | { perLevel: number };

/** What must be worn for a bonus to count. */
export type When = 'always' | 'armored' | 'unarmored' | 'unarmoredNoShield' | 'notHeavy';

/** Skills are ids. Weapons, tools and languages are names, as the sheet shows them. */
export interface Training {
  skills?: string[];
  saves?: Ability[];
  weapons?: string[];
  armor?: Armor['category'][];
  shields?: boolean;
  tools?: string[];
  languages?: string[];
}

export type Effect =
  | {
      kind: 'bonus';
      /** 'saves' is all six saving throws. */
      target: 'ac' | 'speed' | 'initiative' | 'hpMax' | 'hpPerLevel' | 'saves';
      value: Amount;
      /** 'always' when missing. */
      when?: When;
    }
  /** `base` (10 when missing) + these modifiers. A shield adds to it, but with `shield` false it doesn't count while one is held. */
  | { kind: 'unarmoredAc'; abilities: Ability[]; base?: number; shield?: boolean }
  | { kind: 'training'; training: Training }
  /** Raises a score, though never past `max`. */
  | { kind: 'ability'; ability: Ability; value: number; max: number }
  /**
   * Spell ids he always has prepared, or knows, from each level. With `free`, he can cast them without a slot.
   * But a level 1+ spell that is only free 'atWill', or has `onlyFree` as he can cast it in no other way, isn't
   * prepared, and can still be picked. If he learns it too, that takes another effect without `free`, before
   * this one. `note` says what limits the casting without a slot.
   */
  | { kind: 'spells'; spells: Record<number, string[]>; free?: FreeCasting; onlyFree?: true; note?: string }
  /**
   * The spellcasting ability for the spells of the same feature, or of the whole item if it is from one of the
   * item's own choices. From an option, it doesn't count for the other options of its choice.
   */
  | { kind: 'spellAbility'; ability: Ability }
  /** Half the Proficiency Bonus, rounded down, on the skills he isn't proficient in. */
  | { kind: 'halfProficiency' }
  /** He can cast a Ritual straight from his spellbook, without having it prepared. */
  | { kind: 'ritualsFromBook' }
  | { kind: 'skillBonus'; skills: string[]; value: Amount }
  /** Instead of the species' own. */
  | { kind: 'size'; size: string };

/** What a rest gives back: 'all' for everything. */
export type Restored = number | 'all';

/** Casting without a slot. */
export type FreeCasting = 'atWill' | { uses: Amount; shortRest: Restored; longRest: Restored };

export interface Spellcasting {
  ability: Ability;
  /** Slots of each spell level, by character level: {1: {1: 2, 2: 3}, 2: {3: 2}}. */
  slots: Record<number, ByLevel>;
  /** When spent slots come back. A Short Rest also covers a Long one. */
  restore: 'short' | 'long';
}

/** Which spells a choice offers. All parts must hold. */
export interface SpellFilter {
  /** Class ids whose lists it draws from, by the character's level: {1: ['bard'], 10: ['bard', 'cleric']}. */
  lists: Record<number, string[]>;
  /** Single spells offered besides those on the lists. */
  also?: string[];
  min: number;
  /** 'slots' is the highest level he has a slot for. */
  max: number | 'slots';
  schools?: School[];
  ritual?: true;
  /** The casting time, as the spell has it: 'Action'. */
  time?: string;
  /** Only from the spells in his book, or from those he knows already. Picking a known one only marks it. */
  among?: 'book' | 'known';
}

export interface Tracker {
  id: string;
  name: string;
  /** 'uses' is spent and restored. 'counter' starts at 0 and moves freely. 'uses' when missing. */
  mode?: 'uses' | 'counter';
  /** null: a counter with no limit. */
  max: ByLevel | 'proficiencyBonus' | Amount | null;
  /** Uses restored by the rest, or taken off a counter. 'all' sets either to 0. */
  shortRest: Restored | { byLevel: Record<number, Restored> };
  longRest: Restored | { byLevel: Record<number, Restored> };
  /** Something to know about it, shown after what the rests do. */
  note?: string;
}

export interface Option {
  id: string;
  name: string;
  text?: string;
  /** The character level it asks for. Below it, the option is offered but can't be picked. */
  level?: number;
  /** The id of another option of the same choice, without which this one can't be picked. */
  needs?: string;
  /** How many times it can be picked. Its own choices then ask for as many times more. 1 when missing. */
  repeat?: number;
  effects?: Effect[];
  /** Active while the option is chosen. One level deep only. */
  choices?: Choice[];
}

export interface Choice {
  id: string;
  label: string;
  count: ByLevel;
  /**
   * Empty for a subclass choice, whose options are the class's subclasses in the library, and for a
   * spell choice, whose options are the library's spells that `spells` allows. An expertise choice offers
   * the skills the character is proficient in: only those named here, or any of them when it is empty. A
   * skill choice may offer tools too, each with an effect that gives the training.
   */
  options: Option[];
  kind: 'skill' | 'expertise' | 'abilityBoost' | 'subclass' | 'equipment' | 'language' | 'tool' | 'spell' | 'plain';
  /** abilityBoost only: the most that one ability can be raised by. */
  maxEach?: number;
  /** abilityBoost only: the highest a score can be raised to. 20 when missing. */
  max?: number;
  /**
   * An option taken in one choice is unavailable in the others with the same name here, and so is one with
   * the id of a feature he has. Skill, language and expertise choices do this among their own kind without
   * it, tools do it with skills, and so do the spells he has and those in his book.
   */
  distinct?: string;
  /** Spell only: what it offers. */
  spells?: SpellFilter;
  /** Spell only: the picks go in his spellbook, and he doesn't have them prepared. */
  book?: true;
  /**
   * Spell only: the picks are always prepared. They come before ordinary picks, so one of the same spell
   * opens up again.
   */
  always?: true;
  /** Spell only: he can cast the picks without a slot. */
  free?: FreeCasting;
  /** Never shown as still to choose. */
  optional?: true;
  /** What he needs to know to choose, shown once in the picker. */
  note?: string;
}

export interface Feature {
  id: string;
  name: string;
  level: number;
  text: string;
  /** Ids of spells that the text names, to read from here. He doesn't have them through this. */
  spellsToRead?: string[];
  /** A value by level from the class's table, such as Rage Damage. */
  column?: { name: string; values: Record<number, string> };
  effects?: Effect[];
  spellcasting?: Spellcasting;
  tracker?: Tracker;
  choices?: Choice[];
}

export interface ContentItem {
  id: string;
  name: string;
  edition: Edition;
  source: 'srd' | 'homebrew';
  description?: string;
  features: Feature[];
  choices: Choice[];
}

export interface Species extends ContentItem {
  creatureType: string;
  size: string;
  speed: number;
}

export interface Background extends ContentItem {
  skills: string[];
  tools: string[];
}

export interface ClassDef extends ContentItem {
  hitDie: number;
  fixedHp: number;
  saves: Ability[];
  weapons: string[];
  armor: Armor['category'][];
  shields: boolean;
  tools: string[];
  suggestedScores?: Record<Ability, number>;
  /** The class this was copied from, whose subclasses it also offers. */
  subclassesFrom?: string;
}

export interface Subclass extends ContentItem {
  classId: string;
}

export interface Armor {
  id: string;
  name: string;
  category: 'light' | 'medium' | 'heavy';
  base: number;
  /** null means the whole Dexterity modifier. */
  maxDex: number | null;
  stealthDisadvantage: boolean;
  /** The Strength score it asks for. */
  strength?: number;
}

export type School = 'abjuration' | 'conjuration' | 'divination' | 'enchantment'
  | 'evocation' | 'illusion' | 'necromancy' | 'transmutation';

export interface Spell {
  id: string;
  name: string;
  /** 0 is a cantrip. */
  level: number;
  school: School;
  /** Ids of the classes whose list it is on. */
  lists: string[];
  /** As printed, without 'or Ritual'. */
  time: string;
  ritual?: true;
  range: string;
  /** With the materials, as printed: 'V, S, M (powdered rhubarb leaf)'. */
  components: string;
  /** As printed: 'Concentration, up to 1 minute'. */
  duration: string;
  concentration?: true;
  /** Paragraphs split by '\n'. A table row is one line, its cells joined by ' | '. */
  text: string;
  edition: Edition;
  source: 'srd' | 'homebrew';
}

export interface Library {
  species: Species[];
  classes: ClassDef[];
  subclasses: Subclass[];
  backgrounds: Background[];
  armor: Armor[];
  spells: Spell[];
  skills: { id: string; name: string; ability: Ability }[];
  /** Choices every character has. */
  common: Choice[];
  grantedLanguages: string[];
}
