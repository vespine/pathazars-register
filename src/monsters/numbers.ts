// The numbers of a monster: what its danger gives it, one step up or down for each nudge, and in place of
// those whatever he has set himself.

import type { Ability } from '../rules/types';
import { atDanger, proficiencyBonusAt, TYPE_SCORES, xpAt, type Range } from './byDanger';
import { partsOf, type Attack, type Monster, type Nudge, type Size } from './model';
import { averageOf, readRoll, rollOf, type Die, type Roll } from './roll';

export interface Numbers {
  armorClass: number;
  hitPoints: Roll;
  proficiencyBonus: number;
  xp: number;
  scores: Record<Ability, number>;
  initiative: number;
  passivePerception: number;
  toHit: number;
  dc: number;
  /** How many on its turn. */
  attacks: number;
  /** What one attack does if it hits, or if the saving throw fails. */
  damage(a: Attack): Roll;
}

const HIT_DICE: Record<Size, Die> = { Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12, Gargantuan: 20 };

/** The one that suits it first. The others are for when that can't give the damage there should be. */
const DAMAGE_DICE: Record<Attack['share'], Die[]> = {
  small: [4, 6, 8, 10, 12],
  usual: [6, 8, 10, 12, 4],
  big: [10, 12, 8, 6, 4],
};
const PART_OF_USUAL: Record<Attack['share'], number> = { small: 0.5, usual: 1, big: 1.5 };
/** Of damage. Nobody wants to pick up a dozen d4s. */
const MOST_DICE: Record<Die, number> = { 4: 4, 6: 20, 8: 20, 10: 20, 12: 20, 20: 20 };
/** The modifiers from Constitution 10 to 30. */
const CONSTITUTIONS = Array.from({ length: 11 }, (_, modifier) => modifier);

export const modifier = (score: number): number => Math.floor((score - 10) / 2);

/** Halfway from the middle to the lowest or highest, and at least 1 if there is any room. */
function nudged([lowest, middle, highest]: Range, nudge: Nudge): number {
  if (nudge === 0) return middle;
  return nudge > 0 ? Math.ceil((middle + highest) / 2) : Math.floor((lowest + middle) / 2);
}

/** This score if it has this modifier, or else an even one that has. */
const withModifier = (score: number, wanted: number): number => (modifier(score) === wanted ? score : 10 + 2 * wanted);

/** One way to come to its Hit Points. */
interface Toughness {
  /** Its modifier. */
  constitution: number;
  hitPoints: Roll;
}

/**
 * Hit Dice of its size, each with its Constitution, that come near to what there should be. That is with the
 * Constitution of its type, or one close to it if that comes nearer, unless he has set it himself.
 */
function toughnessOf(range: Range, nudge: Nudge, die: Die, usual: number, isHis: boolean): Toughness {
  const [lowest, , highest] = range;
  const target = nudged(range, nudge);
  /** How many Hit Points off are no worse than a Constitution modifier that is 1 off. */
  const worth = Math.max(1, target / 20);
  const ways = (isHis ? [usual] : CONSTITUTIONS).flatMap((constitution) => {
    const each = (die + 1) / 2 + constitution;
    const count = each > 0 ? Math.max(1, Math.floor(target / each)) : 1;
    return [count, count + 1].map((n) => {
      const { average, dice } = rollOf(n, die, n * constitution);
      const off = Math.abs(average - target);
      return { constitution, hitPoints: { average: Math.max(1, average), dice }, off, cost: off + Math.abs(constitution - usual) * worth };
    });
  });
  ways.sort((a, b) => a.cost - b.cost || a.off - b.off);
  return ways.find(({ hitPoints: { average } }) => average >= lowest && average <= highest) ?? ways[0]!;
}

/** Dice that give just this average, with the usual bonus if any do, or else with the nearest there is. */
function diceFor(average: number, bonus: number, dice: Die[]): Roll {
  if (average <= 1) return { average, dice: '' };
  const ways = dice.flatMap((die) =>
    Array.from({ length: MOST_DICE[die] }, (_, i) => {
      const own = average - averageOf(i + 1, die, 0);
      // Dice with something taken off look odd.
      return { count: i + 1, die, own, cost: Math.abs(own - bonus) + (own < 0 ? 10 : 0) };
    }),
  );
  // The first of the best, as the dice that suit it best come first.
  const { count, die, own } = ways.reduce((best, way) => (way.cost < best.cost ? way : best));
  return rollOf(count, die, own);
}

export function numbersOf(m: Monster): Numbers {
  const { own, nudges } = m;
  const table = atDanger(m.danger);
  const proficiencyBonus = proficiencyBonusAt(m.danger);
  const toHit = table.toHit[1];
  const attackModifier = toHit - proficiencyBonus;
  const [str, dex, con, int, wis, cha] = TYPE_SCORES[m.type];
  const hisConstitution = own.scores?.con;
  const { constitution, hitPoints } = toughnessOf(
    table.hitPoints, nudges.tough, HIT_DICE[m.size], modifier(hisConstitution ?? con), hisConstitution !== undefined,
  );
  const scores = {
    // The better of the two is what it attacks with, so that gives the bonus to hit.
    str: str >= dex ? withModifier(str, attackModifier) : str,
    dex: dex > str ? withModifier(dex, attackModifier) : dex,
    con: withModifier(con, constitution),
    int,
    wis,
    cha,
    ...own.scores,
  };
  const hit = nudged(table.damage, nudges.hits);
  const perception = m.skills.includes('perception') ? proficiencyBonus : 0;
  return {
    armorClass: own.armorClass ?? nudged(table.armorClass, nudges.armor),
    hitPoints: (own.hitPoints !== undefined && readRoll(own.hitPoints)) || hitPoints,
    proficiencyBonus,
    // In the rules, those of danger 0 that can't hurt anybody are worth nothing.
    xp: m.danger === '0' && !partsOf(m).some((p) => p.attack) ? 0 : xpAt(m.danger),
    scores,
    initiative: modifier(scores.dex),
    passivePerception: 10 + modifier(scores.wis) + perception,
    toHit,
    dc: table.dc[1],
    attacks: own.attacks ?? table.attacks[1],
    damage({ kind, share, own: his }) {
      const set = his?.dice === undefined ? null : readRoll(his.dice);
      if (set) return set;
      // In the rules, what fills an area does about as much as all the attacks of a turn, whose place it takes.
      const usual = kind === 'area' ? hit * table.attacks[1] : hit;
      const average = Math.max(1, Math.floor(usual * PART_OF_USUAL[share]));
      return diceFor(average, kind === 'area' ? 0 : attackModifier, DAMAGE_DICE[share]);
    },
  };
}
