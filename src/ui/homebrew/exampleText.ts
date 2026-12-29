// An included item, or one of its features, written out for "See examples".

import { builtIn } from '../../content';
import { lookUp, type Example } from '../../homebrew/hints';
import type { Ability, Background, Choice, ClassDef, ContentItem, Feature, Species, Subclass } from '../../rules/types';
import { ABILITY_NAMES } from '../format';

const list = (names: string[]): string => names.join(', ') || 'none';
const abilityName = (a: Ability): string => new Map(ABILITY_NAMES).get(a)!;
const optionNames = (c: Choice | undefined): string[] => c?.options.map((o) => o.name) ?? [];
const hasKind = (kind: Choice['kind']) => (c: Choice) => c.kind === kind;

const equipmentLines = ({ choices }: ContentItem): string[] => [
  'Starting equipment:',
  ...(choices.find(hasKind('equipment'))?.options ?? []).map((o) => `${o.name}: ${o.text}`),
];

function toolsText(item: Background | ClassDef): string {
  const picks = item.choices.filter(hasKind('tool')).map((c) => `${c.count[1]} to choose`);
  return `Tools: ${list([...item.tools, ...picks])}`;
}

function speciesLines(s: Species): string[] {
  return [
    `Creature type: ${s.creatureType}`,
    ...(s.size ? [`Size: ${s.size}`] : []),
    `Speed: ${s.speed} feet`,
    ...s.choices.map((c) => `You pick: ${c.label} (${list(optionNames(c))})`),
    `Traits: ${list(s.features.map((f) => f.name))}`,
  ];
}

const backgroundLines = (b: Background): string[] => [
  `Ability scores: ${list(optionNames(b.choices.find(hasKind('abilityBoost'))))}`,
  `Skills: ${list(b.skills.map((id) => builtIn.skills.find((s) => s.id === id)?.name ?? id))}`,
  toolsText(b),
  `Feat: ${list(b.features.map((f) => f.name))}`,
  ...equipmentLines(b),
];

const ARMOUR: Record<ClassDef['armor'][number], string> = { light: 'Light', medium: 'Medium', heavy: 'Heavy' };

function classLines(c: ClassDef): string[] {
  const skill = c.choices.find(hasKind('skill'));
  const scores = ABILITY_NAMES.map(([a, name]) => `${name} ${c.suggestedScores?.[a]}`);
  return [
    `Hit Die: d${c.hitDie}`,
    `Saving throws: ${list(c.saves.map(abilityName))}`,
    `Weapons: ${list(c.weapons)}`,
    `Armour: ${list([...c.armor.map((a) => ARMOUR[a]), ...(c.shields ? ['Shields'] : [])])}`,
    toolsText(c),
    `Skills: ${skill?.count[1] ?? 0} from ${list(optionNames(skill))}`,
    ...equipmentLines(c),
    ...(c.suggestedScores ? [`Suggested scores: ${list(scores)}`] : []),
  ];
}

const subclassLines = (s: Subclass): string[] => [
  `Belongs to: ${builtIn.classes.find((c) => c.id === s.classId)?.name}`,
  ...s.features.map((f) => `Level ${f.level}: ${f.name}`),
];

function itemLines(kind: Example['kind'], item: ContentItem): string[] {
  switch (kind) {
    case 'species':
      return speciesLines(item as Species);
    case 'background':
      return backgroundLines(item as Background);
    case 'class':
      return classLines(item as ClassDef);
    case 'subclass':
      return subclassLines(item as Subclass);
  }
}

/** Its text, with what it lets him pick and what grows with level. */
function featureLines({ text, choices = [], column }: Feature): string[] {
  const steps = Object.entries(column?.values ?? {}).map(([level, value]) => `${value} at level ${level}`);
  return [
    text,
    ...choices.flatMap((c) => c.options.map((o) => (o.text ? `${o.name}. ${o.text}` : o.name))),
    ...(column ? [`${column.name}: ${steps.join(', ')}.`] : []),
  ];
}

export interface WrittenOut {
  name: string;
  /** Whose it is and why it is an example. */
  about: string;
  text: string;
}

export function writeOut(e: Example): WrittenOut {
  const { item, feature } = lookUp(e);
  return feature
    ? { name: feature.name, about: `${item.name}: ${e.why}`, text: featureLines(feature).join('\n') }
    : { name: item.name, about: e.why, text: itemLines(e.kind, item).join('\n') };
}

/** One in a sentence: "A Dwarf has Dwarven Toughness (more Hit Points)." */
export function inShort(e: Example): string {
  const { item, feature } = lookUp(e);
  if (!feature) return `${item.name} (${e.why}).`;
  const article = e.kind === 'subclass' ? 'The' : /^[AEIOU]/.test(item.name) ? 'An' : 'A';
  return `${article} ${item.name} has ${feature.name} (${e.why}).`;
}
