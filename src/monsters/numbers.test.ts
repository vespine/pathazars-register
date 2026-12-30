import { describe, expect, it } from 'vitest';
import { clatterjaw, soggyBottom } from '../test/monsters';
import { atDanger, DANGER_WORDS, dangerWords, proficiencyBonusAt, xpAt } from './byDanger';
import { CREATURE_TYPES, DANGERS, newMonster, SIZES, type Attack, type Monster, type Nudge } from './model';
import { modifier, numbersOf } from './numbers';
import { readRoll } from './roll';

const NUDGES: Nudge[] = [-1, 0, 1];
const attack = (change: Partial<Attack> = {}): Attack => ({ kind: 'melee', damageType: 'Fire', share: 'usual', ...change });
const blank = (change: Partial<Monster> = {}): Monster => ({ ...newMonster(), ...change });
const every = (nudge: Nudge) => ({ tough: nudge, hits: nudge, armor: nudge });

describe('a roll', () => {
  it.each([
    ['2d6 + 2', 9, '2d6 + 2'], ['2d6+2', 9, '2d6 + 2'], [' 3D6 ', 10, '3d6'], ['1d8 - 1', 3, '1d8 − 1'], ['1d8 − 1', 3, '1d8 − 1'],
    ['7', 7, ''], ['1d4 - 5', 0, '1d4 − 5'],
  ])('%s has its average, rounded down', (text, average, dice) => {
    expect(readRoll(text)).toEqual({ average, dice });
  });
  it.each(['', 'd6', '2d7', '2d6 +', '0d6', '2d6 + 2 + 2', '-3', '1e3'])('%j is not one', (text) => {
    expect(readRoll(text)).toBeNull();
  });
});

describe('the rules at each danger', () => {
  it('are the SRD’s Proficiency Bonus and XP', () => {
    const at = (dangers: readonly (typeof DANGERS)[number][]) => dangers.map((d) => [proficiencyBonusAt(d), xpAt(d)]);
    expect(at(['0', '1/8', '1/2', '1', '4', '5', '8', '9', '12', '13'])).toEqual([
      [2, 10], [2, 25], [2, 100], [2, 200], [2, 1100], [3, 1800], [3, 3900], [4, 5000], [4, 8400], [5, 10_000],
    ]);
    expect(at(['16', '17', '20', '21', '24', '25', '28', '29', '30'])).toEqual([
      [5, 15_000], [6, 18_000], [6, 25_000], [7, 33_000], [7, 62_000], [8, 75_000], [8, 120_000], [9, 135_000], [9, 155_000],
    ]);
  });

  it('have words, each danger once and in order', () => {
    expect(DANGER_WORDS.flatMap((w) => w.dangers)).toEqual([...DANGERS]);
    expect((['0', '1/8', '1/2', '1', '2', '16', '17', '30'] as const).map(dangerWords)).toEqual([
      'Harmless, probably', 'A nuisance', 'A nuisance', 'Trouble for beginners', 'Trouble for beginners',
      'They will write songs about it', 'Run', 'Run',
    ]);
  });

  it('are nothing for one of danger 0 that cannot hurt anybody', () => {
    expect(numbersOf(soggyBottom()).xp).toBe(0);
    const drip = { id: 'drip', name: 'Drip', text: '', attack: attack() };
    expect(numbersOf(soggyBottom({ actions: [drip] })).xp).toBe(10);
    expect(numbersOf(soggyBottom({ danger: '1/8' })).xp).toBe(25);
  });
});

describe.each(DANGERS)('danger %s', (danger) => {
  const table = atDanger(danger);
  const within = ([lowest, , highest]: readonly [number, number, number], n: number) => n >= lowest && n <= highest;

  it('gives the middle of the table', () => {
    const n = numbersOf(blank({ danger }));
    expect([n.armorClass, n.toHit, n.dc, n.attacks, n.damage(attack()).average]).toEqual(
      [table.armorClass[1], table.toHit[1], table.dc[1], table.attacks[1], table.damage[1]],
    );
    expect(table.attacks[1]).toBeGreaterThan(0);
  });

  it('stays between the lowest and the highest without a nudge, for every type and size', () => {
    const outside: string[] = [];
    for (const type of CREATURE_TYPES) for (const size of SIZES) {
      const n = numbersOf(blank({ danger, type, size }));
      const all: [readonly [number, number, number], number][] = [
        [table.armorClass, n.armorClass], [table.hitPoints, n.hitPoints.average], [table.toHit, n.toHit],
        [table.dc, n.dc], [table.attacks, n.attacks], [table.damage, n.damage(attack()).average],
      ];
      all.forEach(([range, value], i) => {
        if (!within(range, value)) outside.push(`${type} ${size}: ${i} is ${value}, not in ${range}`);
      });
    }
    expect(outside).toEqual([]);
  });

  it('gives Hit Dice of its size with its Constitution, that come to the average', () => {
    for (const type of CREATURE_TYPES) for (const size of SIZES) for (const nudge of NUDGES) {
      const { hitPoints, scores } = numbersOf(blank({ danger, type, size, nudges: every(nudge) }));
      const [, count, die, sign, bonus] = /^(\d+)d(\d+)(?: ([+−]) (\d+))?$/.exec(hitPoints.dice)!;
      expect(Number(die)).toBe({ Tiny: 4, Small: 6, Medium: 8, Large: 10, Huge: 12, Gargantuan: 20 }[size]);
      expect((sign === '−' ? -1 : 1) * Number(bonus ?? 0)).toBe(Number(count) * modifier(scores.con));
      expect(readRoll(hitPoints.dice)!.average).toBe(hitPoints.average);
    }
  });

  it('has an attacking score that gives the bonus to hit with the Proficiency Bonus', () => {
    for (const type of CREATURE_TYPES) {
      const { scores, toHit, proficiencyBonus } = numbersOf(blank({ danger, type }));
      expect([modifier(scores.str), modifier(scores.dex)]).toContain(toHit - proficiencyBonus);
      expect(Math.max(...Object.values(scores))).toBeLessThanOrEqual(30);
    }
  });

  it('gives damage dice that come to the average, never more than 20, and more for a bigger share', () => {
    for (const kind of ['melee', 'ranged', 'area'] as const) for (const nudge of NUDGES) {
      const { damage } = numbersOf(blank({ danger, nudges: every(nudge) }));
      const [small, usual, big] = (['small', 'usual', 'big'] as const).map((share) => damage(attack({ kind, share })));
      for (const { average, dice } of [small!, usual!, big!]) {
        expect(average).toBeGreaterThanOrEqual(1);
        if (dice === '') expect(average).toBe(1);
        else expect(readRoll(dice)!.average).toBe(average);
        expect(Number(dice.split('d')[0])).toBeLessThanOrEqual(20);
      }
      expect(small!.average).toBeLessThanOrEqual(usual!.average);
      expect(usual!.average).toBeLessThanOrEqual(big!.average);
    }
  });

  /** What is wrong with a nudge: too little of a change, for what there is without one. */
  const tooClose = (what: string, [less, usual, more]: number[], step: number): string[] => [
    ...(usual! > 1 && less! > Math.max(1, usual! - step) ? [`${what}: ${less} is not below ${usual} by ${step}`] : []),
    ...(less! < 1 ? [`${what}: ${less}`] : []),
    ...(more! < usual! + step ? [`${what}: ${more} is not above ${usual} by ${step}`] : []),
  ];
  const tenth = (n: number) => Math.max(1, Math.ceil(n / 10));

  it('is changed by every nudge, by at least a tenth for Hit Points and damage, for every type and size', () => {
    const wrong: string[] = [];
    for (const type of CREATURE_TYPES) for (const size of SIZES) {
      const each = NUDGES.map((nudge) => numbersOf(blank({ danger, type, size, nudges: every(nudge) })));
      const [armor, tough] = [each.map((n) => n.armorClass), each.map((n) => n.hitPoints.average)];
      wrong.push(...tooClose(`${type} ${size} Armor Class`, armor, 1));
      wrong.push(...tooClose(`${type} ${size} Hit Points`, tough, tenth(table.hitPoints[1])));
      for (const kind of ['melee', 'area'] as const) for (const share of ['small', 'usual', 'big'] as const) {
        const hits = each.map((n) => n.damage(attack({ kind, share })).average);
        wrong.push(...tooClose(`${type} ${size} ${kind} ${share}`, hits, tenth(hits[1]!)));
      }
    }
    expect(wrong).toEqual([]);
  });

  it('is changed by every nudge with any Constitution of his own too', () => {
    const wrong: string[] = [];
    for (const size of SIZES) for (let con = 1; con <= 30; con++) {
      const tough = NUDGES.map((nudge) =>
        numbersOf(blank({ danger, size, nudges: every(nudge), own: { scores: { con } } })).hitPoints.average);
      wrong.push(...tooClose(`${size} ${con}`, tough, tenth(table.hitPoints[1])));
    }
    expect(wrong).toEqual([]);
  });
});

describe('more danger never means weaker', () => {
  const COLUMNS = ['armorClass', 'hitPoints', 'toHit', 'dc', 'damage', 'attacks'] as const;
  const falls = (values: number[]) => DANGERS.filter((_, i) => i > 0 && values[i]! < values[i - 1]!);

  it.each(COLUMNS)('in the middle %s', (column) => {
    expect(falls(DANGERS.map((d) => atDanger(d)[column][1]))).toEqual([]);
  });

  it('in the Hit Points that whole dice come to, for every type and size', () => {
    const wrong: string[] = [];
    for (const type of CREATURE_TYPES) for (const size of SIZES) {
      const at = falls(DANGERS.map((danger) => numbersOf(blank({ danger, type, size })).hitPoints.average));
      if (at.length > 0) wrong.push(`${type} ${size}: ${at}`);
    }
    expect(wrong).toEqual([]);
  });

  it('and a danger with no monsters lies between those that have some', () => {
    for (const column of COLUMNS) {
      const middle = (['24', '25', '26', '27', '28', '29', '30'] as const).map((d) => atDanger(d)[column][1]);
      const [first, last] = [middle[0]!, middle.at(-1)!];
      middle.forEach((n, i) => expect(Math.abs(n - (first + ((last - first) * i) / 6))).toBeLessThanOrEqual(1));
    }
  });

  it('up to the Tarrasque, the only one of danger 30', () => {
    expect(atDanger('30')).toEqual({
      armorClass: [25, 25, 25], hitPoints: [697, 697, 697], toHit: [19, 19, 19], dc: [27, 27, 27], damage: [30, 30, 30], attacks: [4, 4, 4],
    });
  });
});

it('an area does as much as all the attacks of a turn', () => {
  const { damage, attacks } = numbersOf(blank({ danger: '10' }));
  expect(attacks).toBe(2);
  expect(damage(attack({ kind: 'area' })).average).toBe(2 * damage(attack()).average);
});

it('what he has set stays when the danger or a nudge changes, and the rest follows', () => {
  const bite = clatterjaw().actions[0]!.attack!;
  const small = numbersOf(clatterjaw({ danger: '1/4' }));
  const big = numbersOf(clatterjaw({ danger: '20', nudges: every(-1) }));
  for (const n of [small, big]) {
    expect(n).toMatchObject({ armorClass: 14, hitPoints: { average: 90, dice: '12d10 + 24' }, attacks: 2 });
    expect(n.scores.str).toBe(18);
    expect(n.damage(bite)).toEqual({ average: 15, dice: '2d10 + 4' });
  }
  expect([small.toHit, big.toHit]).toEqual([4, 14]);
  expect([small.dc, big.dc]).toEqual([10, 21]);
  expect(big.damage(attack()).average).toBeGreaterThan(small.damage(attack()).average);
});

it('Hit Points of his own may be a plain number', () => {
  expect(numbersOf(blank({ own: { hitPoints: '1' } })).hitPoints).toEqual({ average: 1, dice: '' });
});

it('a Constitution of his own is in the Hit Dice, however low', () => {
  expect(numbersOf(blank({ danger: '1', own: { scores: { con: 18 } } })).hitPoints.dice).toMatch(/^3d8 \+ 12$/);
  for (const size of SIZES) {
    const { hitPoints } = numbersOf(blank({ size, own: { scores: { con: 1 } } }));
    expect(hitPoints.average).toBeGreaterThanOrEqual(1);
  }
});

it('Initiative is from Dexterity, and Passive Perception from Wisdom and the skill', () => {
  const own = { scores: { dex: 16, wis: 14 } };
  expect(numbersOf(blank({ own }))).toMatchObject({ initiative: 3, passivePerception: 12 });
  expect(numbersOf(blank({ own, danger: '5', skills: ['perception'] })).passivePerception).toBe(15);
});
