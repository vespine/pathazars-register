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
/** With Constitution 8 too, as one Hit Die may still have to be made weaker. */
const FRAIL_TOO = [-1, ...CONSTITUTIONS];

export const modifier = (score: number): number => Math.floor((score - 10) / 2);

/** The least that a nudge changes Hit Points or damage by: a tenth, and at least 1. */
const leastStep = (usual: number): number => Math.max(1, Math.ceil(usual / 10));

/**
 * Halfway from the middle to the lowest or highest, or this step if that is further, so that a nudge always does
 * something. It may go past what the monsters of the rules have, but never below 1.
 */
function nudged([lowest, middle, highest]: Range, nudge: Nudge, step: number): number {
  if (nudge === 0) return middle;
  if (nudge > 0) return Math.max(Math.ceil((middle + highest) / 2), middle + step);
  return Math.max(1, Math.min(Math.floor((lowest + middle) / 2), middle - step));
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
 * Constitution of its type, or one close to it if that comes nearer, unless he has set it himself. If no such dice
 * will do, as with a very low Constitution, it is a plain number.
 */
function toughnessOf(range: Range, nudge: Nudge, die: Die, usual: number, isHis: boolean): Toughness {
  const [lowest, middle, highest] = range;
  const near = (target: number, constitutions: number[], ...rules: ((average: number) => boolean)[]): Toughness => {
    /** How many Hit Points off are no worse than a Constitution modifier that is 1 off. */
    const worth = Math.max(1, target / 20);
    const ways = (isHis ? [usual] : constitutions).flatMap((constitution) => {
      const each = (die + 1) / 2 + constitution;
      if (each < 1) return [];
      const count = Math.max(1, Math.floor(target / each));
      return [count, count + 1].map((n) => {
        const hitPoints = rollOf(n, die, n * constitution);
        const off = Math.abs(hitPoints.average - target);
        return { constitution, hitPoints, off, cost: off + Math.abs(constitution - usual) * worth };
      });
    });
    ways.sort((a, b) => a.cost - b.cost || a.off - b.off);
    for (const isRight of rules) {
      const way = ways.find(({ hitPoints }) => isRight(hitPoints.average));
      if (way) return way;
    }
    return { constitution: usual, hitPoints: { average: target, dice: '' } };
  };
  const without = near(
    middle,
    CONSTITUTIONS,
    // Not above the middle if that can be, or a danger with the same middle might seem weaker.
    (average) => average >= lowest && average <= middle,
    (average) => average >= lowest && average <= highest,
    // Dice of his own Constitution may not come between them, and are better than none.
    () => isHis,
  );
  if (nudge === 0) return without;
  // Whole dice must not take the nudge away again.
  const step = leastStep(middle);
  const limit = Math.max(1, without.hitPoints.average + nudge * step);
  const target = nudged(range, nudge, step);
  return nudge > 0
    ? near(Math.max(target, limit), CONSTITUTIONS, (average) => average >= limit)
    : near(Math.min(target, limit), FRAIL_TOO, (average) => average <= limit);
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
  const perception = m.skills.includes('perception') ? proficiencyBonus : 0;
  return {
    armorClass: own.armorClass ?? nudged(table.armorClass, nudges.armor, 1),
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
      const times = (kind === 'area' ? table.attacks[1] : 1) * PART_OF_USUAL[share];
      const [lowest, middle, highest] = table.damage.map((n) => Math.max(1, Math.floor(n * times)));
      const average = nudged([lowest!, middle!, highest!], nudges.hits, leastStep(middle!));
      return diceFor(average, kind === 'area' ? 0 : attackModifier, DAMAGE_DICE[share]);
    },
  };
}
