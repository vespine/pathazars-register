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
      target: 'ac' | 'speed' | 'initiative' | 'hpMax' | 'hpPerLevel';
      value: Amount;
      /** 'always' when missing. */
      when?: When;
    }
  /** `base` (10 when missing) + these modifiers. A shield adds to it, but with `shield` false it doesn't count while one is held. */
  | { kind: 'unarmoredAc'; abilities: Ability[]; base?: number; shield?: boolean }
  | { kind: 'training'; training: Training }
  /** Raises a score, though never past `max`. */
  | { kind: 'ability'; ability: Ability; value: number; max: number };

export interface Tracker {
  id: string;
  name: string;
  /** 'uses' is spent and restored. 'counter' starts at 0 and moves freely. 'uses' when missing. */
  mode?: 'uses' | 'counter';
  /** null: a counter with no limit. */
  max: ByLevel | 'proficiencyBonus' | Amount | null;
  /** Uses restored by the rest, or taken off a counter. 'all' sets either to 0. */
  shortRest: number | 'all';
  longRest: number | 'all';
}

export interface Option {
  id: string;
  name: string;
  text?: string;
  effects?: Effect[];
  /** Active while the option is chosen. One level deep only. */
  choices?: Choice[];
}

export interface Choice {
  id: string;
  label: string;
  count: ByLevel;
  /**
   * Empty for a subclass choice, whose options are the class's subclasses in the library, and for an
   * expertise choice, whose options are the skills the character is proficient in.
   */
  options: Option[];
  kind: 'skill' | 'expertise' | 'abilityBoost' | 'subclass' | 'equipment' | 'language' | 'tool' | 'plain';
  /** abilityBoost only: the most that one ability can be raised by. */
  maxEach?: number;
  /** abilityBoost only: the highest a score can be raised to. 20 when missing. */
  max?: number;
  /**
   * An option taken in one choice is unavailable in the others with the same name here. Skill,
   * language and expertise choices do this among their own kind without it.
   */
  distinct?: string;
}

export interface Feature {
  id: string;
  name: string;
  level: number;
  text: string;
  /** A value by level from the class's table, such as Rage Damage. */
  column?: { name: string; values: Record<number, string> };
  effects?: Effect[];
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
