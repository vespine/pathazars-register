// In plain words, the parts of a choice that the forms keep but have no fields for.

import { builtIn } from '../../content';
import type { Ability, Amount, ByLevel, Choice, Effect, Library, Option, Restored, Spellcasting, SpellFilter } from '../../rules/types';
import { ABILITY_NAMES, signed } from '../format';
import { WHENS, WHICH } from './EffectEditor';
import { ARMOR } from './TrainingEditor';

type Skills = Library['skills'];

const wordsFor = <T extends string>(table: [T, string][], value: T): string =>
  table.find(([known]) => known === value)?.[1] ?? value;
const spellName = (id: string): string => builtIn.spells.find((s) => s.id === id)?.name ?? id;
const abilityName = (a: Ability): string => wordsFor(ABILITY_NAMES, a);

function amountText(a: Amount): string {
  if (typeof a === 'number') return signed(a);
  if ('proficiencyBonus' in a) return '+ your Proficiency Bonus';
  if ('ability' in a) return `+ your ${abilityName(a.ability)} modifier (at least ${a.min})`;
  if ('perLevel' in a) return `${signed(a.perLevel)} for every level`;
  const steps = Object.entries(a.byLevel).map(([level, n]) => `${signed(n)} from level ${level}`);
  return steps.join(', ') || signed(0);
}

export function effectText(e: Effect, skills: Skills): string {
  switch (e.kind) {
    case 'bonus': {
      const when = e.when && e.when !== 'always' ? `, ${wordsFor(WHENS, e.when).toLowerCase()}` : '';
      return `Also changes: ${wordsFor(WHICH, e.target)} ${amountText(e.value)}${when}.`;
    }
    case 'ability':
      return `Also changes: ${abilityName(e.ability)} ${signed(e.value)}, up to ${e.max}.`;
    case 'unarmoredAc': {
      const parts = [e.base ?? 10, ...e.abilities.map((a) => `your ${abilityName(a)} modifier`)];
      return `Also changes: Armour Class without armour is ${parts.join(' + ')}.`;
    }
    case 'training': {
      const t = e.training;
      const gives = [
        ...(t.skills ?? []).map((id) => skills.find((s) => s.id === id)?.name ?? id),
        ...(t.saves ?? []).map((a) => `${abilityName(a)} saving throws`),
        ...(t.armor ?? []).map((a) => wordsFor(ARMOR, a)),
        ...(t.shields ? ['Shields'] : []),
        ...(t.weapons ?? []), ...(t.tools ?? []), ...(t.languages ?? []),
      ];
      return `Also gives training: ${gives.join(', ') || 'none yet'}.`;
    }
    case 'spells': {
      const given = Object.entries(e.spells).flatMap(([level, ids]) => ids.map((id) => `${spellName(id)} from level ${level}`));
      return `Also gives spells: ${given.join(', ') || 'none yet'}.`;
    }
    case 'spellAbility':
      return `Also sets the spellcasting ability: ${abilityName(e.ability)}.`;
    case 'halfProficiency':
      return 'Also adds half your Proficiency Bonus to other skills.';
    case 'ritualsFromBook':
      return 'Also lets you cast Rituals from the spellbook.';
    case 'skillBonus': {
      const names = e.skills.map((id) => skills.find((s) => s.id === id)?.name ?? id);
      return `Also changes: ${names.join(', ')} ${amountText(e.value)}.`;
    }
    case 'size':
      return `Also changes: Size ${e.size}.`;
  }
}

export const spellsToReadText = (ids: string[]): string => `Spells to read here: ${ids.map(spellName).join(', ') || 'none yet'}.`;

/** What a rest gives back where that grows with level: "none from level 1, all from level 5". */
export const restSteps = (steps: Record<number, Restored>): string =>
  Object.entries(steps).map(([level, n]) => `${n || 'none'} from level ${level}`).join(', ') || 'none';

/** Slots as "4 of level 1, 2 of level 2". */
const slotsText = (row: ByLevel): string =>
  Object.entries(row).map(([spellLevel, n]) => `${n} of level ${spellLevel}`).join(', ') || 'none';

/** How a feature casts. Of its slots, only the first row and the last, as there can be 20. */
export function spellcastingLines({ ability, slots, restore }: Spellcasting): string[] {
  const rows = Object.entries(slots);
  const [first, last] = [rows[0], rows.at(-1)];
  return [
    `Spells are cast with ${abilityName(ability)}.`,
    ...(first ? [`Spell slots at level ${first[0]}: ${slotsText(first[1])}.`] : ['There are no spell slots yet.']),
    ...(last && last !== first ? [`Spell slots from level ${last[0]}: ${slotsText(last[1])}.`] : []),
    `Spent slots come back after a ${restore === 'short' ? 'Short or Long' : 'Long'} Rest.`,
  ];
}

const capital = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

function levelsText({ min, max }: SpellFilter): string {
  if (max === 0) return 'Only cantrips.';
  const from = min === 0 ? 'Cantrips, and' : `From level ${min}`;
  if (max === 'slots') return `${from} up to the highest level you have a slot for.`;
  return min === max ? `Only level ${min}.` : `${from} up to level ${max}.`;
}

/** What a choice of spells offers, and what comes of the picks. */
export function spellChoiceLines({ spells, book, always, free, optional }: Choice, classes: Library['classes']): string[] {
  const listNames = (ids: string[]) => ids.map((id) => classes.find((c) => c.id === id)?.name ?? capital(id)).join(', ') || 'none';
  const lines: string[] = [];
  if (spells) {
    const steps = Object.entries(spells.lists).map(([level, ids]) => (level === '1' ? listNames(ids) : `From level ${level}: ${listNames(ids)}`));
    if (steps.length > 0) lines.push(`On the sheet, you pick spells from these lists: ${steps.join('. ')}.`);
    if (spells.also) lines.push(`${steps.length > 0 ? 'Also offered' : 'On the sheet, you pick from'}: ${spells.also.map(spellName).join(', ')}.`);
    lines.push(levelsText(spells));
    if (spells.schools) lines.push(`Only ${spells.schools.map(capital).join(', ')}.`);
    if (spells.ritual) lines.push('Only Rituals.');
    if (spells.time !== undefined) lines.push(`Only with this casting time: ${spells.time}.`);
    if (spells.among === 'book') lines.push('Only from the spellbook.');
    if (spells.among === 'known') lines.push('Only from the spells you already have.');
  }
  if (book) lines.push('They go in the spellbook.');
  if (always) lines.push('They are always prepared.');
  if (free) lines.push('You can cast them without a slot.');
  if (optional) lines.push("You don't have to pick any.");
  return lines;
}

/** What an option does beside its text. `among` is the options of its choice, itself included. */
export const optionExtras = (o: Option, skills: Skills, among: Option[] = []): string[] => [
  ...(o.level === undefined ? [] : [`Only from level ${o.level}.`]),
  ...(o.needs === undefined ? [] : [`Needs ${among.find((other) => other.id === o.needs)?.name.trim() || 'another option'}.`]),
  ...(o.repeat === undefined ? [] : [`Can be picked ${o.repeat} ${o.repeat === 1 ? 'time' : 'times'}.`]),
  ...(o.effects ?? []).map((e) => effectText(e, skills)),
  ...(o.choices ?? []).map((c) => {
    const options = c.options.map((inner) => inner.name.trim() || 'Not named yet').join(', ');
    return `Also has its own pick: ${c.label.trim() || o.name.trim() || 'Not named yet'}${options && ` (${options})`}.`;
  }),
];

/** How the sheet treats a choice, where the form has no field for it. */
export function choiceRules(c: Choice): string[] {
  const rules: string[] = [];
  if (c.kind === 'subclass') rules.push('On the sheet, you pick one of the subclasses that belong to this class.');
  if (c.kind === 'expertise') {
    rules.push('On the sheet, you pick from the skills you already have. Expertise adds your Proficiency Bonus twice.');
  }
  if (c.kind === 'abilityBoost') {
    if (c.maxEach !== undefined) rules.push(`No more than ${c.maxEach} on any one ability.`);
    rules.push(`This can't raise a score above ${c.max ?? 20}.`);
  }
  if (c.distinct !== undefined) rules.push("Something picked here can't be picked again in another list of the same kind.");
  if (c.note !== undefined) rules.push(`On the sheet, the list says: ${c.note}`);
  return rules;
}
