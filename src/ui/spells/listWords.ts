// What a list of spells says of itself, going by its fields, so that homebrew says it too.

import type { ActiveChoice } from '../../rules/derive';
import type { SpellFilter } from '../../rules/types';
import { tooFewFit } from './marks';

/** The list for spells he finds and copies in, if there is one. */
const copiedList = (choices: ActiveChoice[]): ActiveChoice | undefined =>
  choices.find(({ choice }) => choice.kind === 'spell' && choice.book && choice.optional);

/** What a list is, in a line. An ordinary one needs none, and a note of its own takes its place. */
export function aboutList({ choice, chosen, count }: ActiveChoice, choices: ActiveChoice[]): string | undefined {
  if (choice.note) return choice.note;
  if (choice.free === 'atWill') return `You can cast ${count === 1 ? 'it' : 'them'} without a slot, as often as you like.`;
  if (choice.book && choice.optional) {
    return "Spells you find on your adventures and copy in. They don't count towards the ones you get by level.";
  }
  if (choice.book) {
    const copied = chosen.length >= count && copiedList(choices);
    const more = copied ? ` Found another spell? Put it in “${copied.choice.label}”.` : '';
    return `Your spellbook holds the spells you know. You prepare some of them to cast.${more}`;
  }
  if (choice.spells?.among === 'book') return 'These come from your spellbook. To see more here, put them in the book first.';
  return undefined;
}

/** What to do when a list has nothing to pick from. */
export function emptyList(active: ActiveChoice, choices: ActiveChoice[]): string {
  const { spells } = active.choice;
  if (spells?.among === 'known') return tooFewFit(active, choices) ?? 'Choose the other spells first.';
  if (spells?.among === 'book') {
    if (!choices.some(({ choice, chosen }) => choice.book && chosen.length > 0)) return 'Put some spells in the spellbook first.';
    return `Your spellbook has no ${whatFits(spells)}. Swap one in${copiedList(choices) ? ', or copy one' : ''}.`;
  }
  return 'There are no spells to choose from yet.';
}

/** The kind of spell that a filter allows, such as "level 1 spell that takes an action". */
function whatFits({ min, max, schools, ritual, time }: SpellFilter): string {
  const levels =
    min === max || (max === 'slots' && min <= 1) ? ''
    : max === 'slots' ? ` of level ${min} or higher`
    : min === 0 ? ` up to level ${max}`
    : ` of levels ${min} to ${max}`;
  const clauses = [
    ...(max === 'slots' ? ['that you have a slot for'] : []),
    ...(time === undefined ? [] : [`that takes ${timeWords(time)}`]),
  ];
  return [
    ...(min === max && min > 0 ? [`level ${min}`] : []),
    ...(schools ? [schools.join(' or ')] : []),
    `${max === 0 ? 'cantrip' : 'spell'}${levels}`,
    ...(ritual ? ['with the Ritual tag'] : []),
    ...(clauses.length > 0 ? [clauses.join(' and ')] : []),
  ].join(' ');
}

/** "an action", "a Bonus Action" or "1 minute". Some times go on to say when, after a comma. */
function timeWords(time: string): string {
  if (time === 'Action') return 'an action';
  const short = time.split(',')[0]!;
  return /^\d/.test(short) ? short : `a ${short}`;
}
