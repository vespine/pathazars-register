// The content format shared by the built-in SRD data and, later, homebrew.

export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type Edition = '5.5e' | '2014';

/** Steps by level: {1: 2, 3: 3} is 2, then 3 from level 3. */
export type ByLevel = Record<number, number>;

/** The value of the latest step reached; 0 before the first. */
export function valueAt(table: ByLevel, level: number): number {
  let value = 0;
  // Integer keys are always listed in ascending order.
  for (const [from, step] of Object.entries(table)) {
    if (Number(from) <= level) value = step;
  }
  return value;
}

export type Effect =
  | { kind: 'bonus'; target: 'ac' | 'speed' | 'initiative' | 'hpMax' | 'hpPerLevel'; value: number }
  /** 10 + these modifiers; a shield is allowed. */
  | { kind: 'unarmoredAc'; abilities: Ability[] };

export interface Tracker {
  id: string;
  name: string;
  max: ByLevel | 'proficiencyBonus';
  /** Uses restored by the rest. */
  shortRest: number | 'all';
  longRest: number | 'all';
}

export interface Option {
  id: string;
  name: string;
  text?: string;
}

export interface Choice {
  id: string;
  label: string;
  count: ByLevel;
  /** Empty for a subclass choice: the options are the class's subclasses in the library. */
  options: Option[];
  kind: 'skill' | 'abilityBoost' | 'subclass' | 'equipment' | 'language' | 'tool' | 'plain';
  /** abilityBoost only. */
  maxEach?: number;
}

export interface Feature {
  id: string;
  name: string;
  level: number;
  text: string;
  effects?: Effect[];
  tracker?: Tracker;
  choices?: Choice[];
}

export interface ContentItem {
  id: string;
  name: string;
  edition: Edition;
  source: 'srd' | 'homebrew';
  features: Feature[];
  choices: Choice[];
}

export interface Species extends ContentItem {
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
  suggestedScores: Record<Ability, number>;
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
}

export interface Library {
  species: Species[];
  classes: ClassDef[];
  subclasses: Subclass[];
  backgrounds: Background[];
  armor: Armor[];
  skills: { id: string; name: string; ability: Ability }[];
  /** Choices every character has. */
  common: Choice[];
  grantedLanguages: string[];
}
