// In plain words, the parts of a choice that the forms keep but have no fields for.

import { builtIn } from '../../content';
import type { Ability, Amount, Choice, Effect, Library, Option } from '../../rules/types';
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

function effectText(e: Effect, skills: Skills): string {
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
    case 'skillBonus': {
      const names = e.skills.map((id) => skills.find((s) => s.id === id)?.name ?? id);
      return `Also changes: ${names.join(', ')} ${amountText(e.value)}.`;
    }
    case 'size':
      return `Also changes: Size ${e.size}.`;
  }
}

/** What an option does beside its text. */
export const optionExtras = (o: Option, skills: Skills): string[] => [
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
  return rules;
}
