// What each side of a monster's page says. The side for everyone is made here, apart from the other, so that
// the secret and the numbers can't get into it. The other is a stat block, as SRD 5.2.1 lays one out.

import { skills as SKILLS } from '../content/srd52/shared/skills';
import type { Ability } from '../rules/types';
import { monsterName, type Attack, type Monster, type Part } from './model';
import { modifier, numbersOf, type Numbers } from './numbers';
import type { Roll } from './roll';

/** Neither the secret nor any number can get in: the type has no place for them. */
export interface ForEveryone {
  name: string;
  /** Its size and type. */
  /** Such as "Large monster". What type it is might be its secret. */
  size: string;
  look: string;
  pitch: string;
}

/** Some words, with what they are about before them. */
export interface Labelled {
  label: string;
  text: string;
}

export interface StatPart {
  id: string;
  /** With how often it can be used. */
  name: string;
  /** What the rules say of an attack. */
  rule: Labelled[];
  /** In his own words. */
  text: string;
}

export interface StatBlock {
  name: string;
  kind: string;
  look: string;
  /** Only the parts that are filled in. */
  secret: Labelled[];
  armorClass: string;
  initiative: string;
  hitPoints: string;
  speed: string;
  scores: { name: string; score: number; modifier: string; save: string }[];
  /** From its skills to its Challenge Rating. */
  facts: Labelled[];
  /** Its traits, and each kind of action, if it has any. */
  sections: { title: string; parts: StatPart[] }[];
}

export const forEveryone = (m: Monster): ForEveryone => ({
  name: monsterName(m), size: `${m.size} monster`, look: m.look.trim(), pitch: m.pitch.trim(),
});

const SCORES: [Ability, short: string, name: string][] = [
  ['str', 'Str', 'Strength'], ['dex', 'Dex', 'Dexterity'], ['con', 'Con', 'Constitution'],
  ['int', 'Int', 'Intelligence'], ['wis', 'Wis', 'Wisdom'], ['cha', 'Cha', 'Charisma'],
];
/** For an attack where he hasn't chosen. In feet. */
const USUAL = { reach: 5, range: 60, area: { shape: 'cone', feet: 15 }, save: 'dex' } as const;
const OFTEN: Record<NonNullable<Part['often']>, string> = { recharge: 'Recharge 5–6', once: '1/Day', three: '3/Day' };
const TIMES = [
  'no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen',
  'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
];
const MULTIATTACK = 'Multiattack';

const withSign = (n: number): string => (n < 0 ? `−${-n}` : `+${n}`);
const rollText = ({ average, dice }: Roll): string => (dice ? `${average} (${dice})` : String(average));
const filledIn = (all: Labelled[]): Labelled[] => all.filter(({ text }) => text !== '');
/** In the order of the alphabet, each once. */
const inOrder = (words: string[]): string => [...new Set(words.map((w) => w.trim()).filter(Boolean))].sort().join(', ');
const either = (names: string[]): string =>
  names.length < 3 ? names.join(' or ') : `${names.slice(0, -1).join(', ')}, or ${names.at(-1)}`;

function areaText({ shape, feet }: NonNullable<Attack['area']>): string {
  // As in "an 80-foot Cone".
  const size = `${/^(8|11$|18$)/.test(String(feet)) ? 'an' : 'a'} ${feet}-foot`;
  switch (shape) {
    case 'cone':
      return `${size} Cone`;
    case 'line':
      return `${size}-long, 5-foot-wide Line`;
    case 'around':
      return `${size} Emanation originating from the monster`;
  }
}

function ruleOf(a: Attack, numbers: Numbers): Labelled[] {
  const damage = `${rollText(numbers.damage(a))} ${a.damageType} damage.`;
  if (a.kind === 'area') {
    const save = SCORES.find(([ability]) => ability === (a.save ?? USUAL.save))![2];
    return [
      { label: `${save} Saving Throw`, text: `DC ${a.own?.dc ?? numbers.dc}, each creature in ${areaText(a.area ?? USUAL.area)}.` },
      { label: 'Failure', text: damage },
      { label: 'Success', text: 'Half damage.' },
    ];
  }
  const toHit = withSign(a.own?.toHit ?? numbers.toHit);
  return [
    a.kind === 'melee'
      ? { label: 'Melee Attack Roll', text: `${toHit}, reach ${a.reach ?? USUAL.reach} ft.` }
      : { label: 'Ranged Attack Roll', text: `${toHit}, range ${a.reach ?? USUAL.range} ft.` },
    { label: 'Hit', text: damage },
  ];
}

/**
 * Where a text leaves the number off after "Saving Throw: DC", "escape DC" or "successful DC", it is the one that goes
 * with the danger. The ideas are written so. One that he has written himself stays.
 */
const DC_LEFT_OFF = /\b(Saving Throw:|escape|successful) DC\b(?! ?\d)/g;
const withDc = (text: string, dc: number): string => text.replace(DC_LEFT_OFF, `$1 DC ${dc}`);
export const leavesDcOff = (text: string): boolean => text.search(DC_LEFT_OFF) >= 0;

/** What the page says of one thing that it has or does. `what` is what that is called without a name. */
export const statPart = ({ id, name, text, often, attack }: Part, what: string, numbers: Numbers): StatPart => ({
  id,
  name: `${name.trim() || `Unnamed ${what}`}${often ? ` (${OFTEN[often]})` : ''}`,
  rule: attack ? ruleOf(attack, numbers) : [],
  text: withDc(text.trim(), numbers.dc),
});

/** Which attacks it makes on its turn, if more than one, unless he has written that himself. */
function multiattack({ actions }: Monster, { attacks }: Numbers): StatPart[] {
  if (attacks < 2 || actions.some(({ name }) => name.trim().toLowerCase() === MULTIATTACK.toLowerCase())) return [];
  // One that needs a moment, or fills an area, takes the whole turn.
  const usable = actions.filter(({ attack, often }) => attack && attack.kind !== 'area' && !often);
  if (usable.length === 0) return [];
  const names = [...new Set(usable.map(({ name }) => name.trim()))];
  const which =
    names.includes('') ? 'attacks'
    : names.length === 1 ? `${names[0]} attacks`
    : `attacks, using ${either(names)} in any combination`;
  return [{ id: MULTIATTACK, name: MULTIATTACK, rule: [], text: `The monster makes ${TIMES[attacks]} ${which}.` }];
}

export function forTheDungeonMaster(m: Monster): StatBlock {
  const numbers = numbersOf(m);
  const { walk, burrow, climb, fly, swim } = m.speeds;
  const special = [['Burrow', burrow], ['Climb', climb], ['Fly', fly], ['Swim', swim]] as const;
  const { resists, immune, hates, conditions } = m.shrugsOff;
  const skillText = ({ id, name, ability }: (typeof SKILLS)[number]) =>
    m.skills.includes(id) ? [`${name} ${withSign(modifier(numbers.scores[ability]) + numbers.proficiencyBonus)}`] : [];
  const parts = (all: Part[], what: string): StatPart[] => all.map((part) => statPart(part, what, numbers));
  return {
    name: monsterName(m),
    kind: `${m.size} ${m.type}`,
    look: m.look.trim(),
    secret: filledIn([
      { label: 'What it really is', text: m.secret.truth.trim() },
      { label: 'How somebody could find out', text: m.secret.tell.trim() },
      { label: 'What it wants', text: m.secret.wants.trim() },
    ]),
    armorClass: String(numbers.armorClass),
    initiative: `${withSign(numbers.initiative)} (${10 + numbers.initiative})`,
    hitPoints: rollText(numbers.hitPoints),
    speed: [`${walk} ft.`, ...special.flatMap(([name, feet]) => (feet === undefined ? [] : [`${name} ${feet} ft.`]))].join(', '),
    scores: SCORES.map(([ability, name]) => {
      const score = numbers.scores[ability];
      // It is no better at saving throws than its scores make it.
      return { name, score, modifier: withSign(modifier(score)), save: withSign(modifier(score)) };
    }),
    facts: filledIn([
      { label: 'Skills', text: SKILLS.flatMap(skillText).join(', ') },
      { label: 'Vulnerabilities', text: inOrder(hates) },
      { label: 'Resistances', text: inOrder(resists) },
      { label: 'Immunities', text: [inOrder(immune), inOrder(conditions)].filter(Boolean).join('; ') },
      { label: 'Senses', text: [m.senses.trim(), `Passive Perception ${numbers.passivePerception}`].filter(Boolean).join('; ') },
      { label: 'Languages', text: m.languages.trim() || 'None' },
      {
        label: 'CR',
        text: `${m.danger} (XP ${numbers.xp.toLocaleString('en-GB')}; PB ${withSign(numbers.proficiencyBonus)})`,
      },
    ]),
    sections: [
      { title: 'Traits', parts: parts(m.traits, 'trait') },
      { title: 'Actions', parts: [...multiattack(m, numbers), ...parts(m.actions, 'action')] },
      { title: 'Bonus Actions', parts: parts(m.bonusActions, 'Bonus Action') },
      { title: 'Reactions', parts: parts(m.reactions, 'Reaction') },
    ].filter((section) => section.parts.length > 0),
  };
}
