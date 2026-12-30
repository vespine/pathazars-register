// What Phineas makes of a monster, beside the free rules' monsters of the same danger. It is a comparison and never a
// rule, and he is never unkind about it.

import { atDanger, type Range } from '../byDanger';
import { DANGERS, type Monster, type Part } from '../model';
import { numbersOf } from '../numbers';

export interface MonsterRemark {
  id: 'nameless' | 'namelessPart' | 'actions' | 'hit' | 'armor' | 'hitPoints' | 'hates' | 'moment';
  text: string;
  /** The step of the guide where he can change it. */
  step: number;
  /** A pat on the back. */
  fine: boolean;
}

/** As many as he can keep in his head. */
export const ENOUGH_ACTIONS = 4;
/** From here on, two in three of the free rules' monsters have something that they can't do every turn. */
const BIG = DANGERS.indexOf('5');

type Beside = 'more' | 'same' | 'less';

/** Halfway to the highest or beyond is more than most, and halfway to the lowest or beyond is less. */
function beside(n: number, [lowest, middle, highest]: Range): Beside {
  if (n > middle && n >= (middle + highest) / 2) return 'more';
  if (n < middle && n <= (lowest + middle) / 2) return 'less';
  return 'same';
}

function actionsRemark({ actions, bonusActions }: Monster): MonsterRemark {
  const n = actions.length + bonusActions.length;
  const say = (text: string, fine: boolean): MonsterRemark => ({ id: 'actions', text, step: 3, fine });
  if (n === 0) return say('It doesn’t do anything yet. That’s allowed. I once sold a very good rock.', false);
  if (n === 1) return say('It does one thing. A specialist. I like that.', true);
  if (n <= ENOUGH_ACTIONS) return say(`It has ${n} things to do. That’s plenty, and you’ll remember all of them.`, true);
  return say(`It has ${n} things to do. That’s a lot to remember in a fight. You could save one for the next monster.`, false);
}

function hitRemarks(m: Monster): MonsterRemark[] {
  const numbers = numbersOf(m);
  const table = atDanger(m.danger);
  const say = (text: string, fine: boolean): MonsterRemark => ({ id: 'hit', text, step: 3, fine });
  const attacks = m.actions.concat(m.bonusActions, m.reactions).flatMap(({ name, often, attack }) => {
    if (!attack) return [];
    // An area takes the place of all the attacks of a turn, or does half as much if it can be used every turn.
    const times = attack.kind === 'area' ? table.attacks[1] * (often ? 1 : 0.5) : 1;
    const [lowest, middle, highest] = table.damage.map((n) => Math.max(1, Math.floor(n * times)));
    return [{ name: name.trim(), is: beside(numbers.damage(attack).average, [lowest!, middle!, highest!]) }];
  });
  if (attacks.length === 0) return [];
  const others = [...new Map(attacks.filter((a) => a.is !== 'same').map((a) => [`${a.is} ${a.name}`, a])).values()];
  if (others.length === 0) return [say('It hits about as hard as most at this danger. Nobody can complain. They’ll try.', true)];
  return others.map(({ name, is }) => {
    const its = name ? `Its ${name} hits` : 'One thing with no name hits';
    return is === 'more'
      ? say(`${its} harder than most at this danger. I’d charge extra.`, false)
      : say(`${its} softer than most at this danger. Some customers like that.`, false);
  });
}

function toughnessRemarks(m: Monster): MonsterRemark[] {
  const { armorClass, hitPoints } = numbersOf(m);
  const table = atDanger(m.danger);
  // Whole Hit Dice can come out a little below the middle or a nudge, which is none of his doing.
  const byNudge = ({ '-1': 'less', 0: 'same', 1: 'more' } as const)[m.nudges.tough];
  const armor = beside(armorClass, table.armorClass);
  const tough = m.own.hitPoints === undefined ? byNudge : beside(hitPoints.average, table.hitPoints);
  const ac = `Armor Class ${armorClass}`;
  const hp = `Hit Points ${hitPoints.average}`;
  return [
    {
      id: 'armor',
      text: {
        more: `${ac}, more than most at this danger. You’d have more luck hitting the weather.`,
        same: `${ac}, about the same as most at this danger. A fair target.`,
        less: `${ac}, less than most at this danger. Easy to hit. I’ll pack it in straw.`,
      }[armor],
      step: 2,
      fine: armor === 'same',
    },
    {
      id: 'hitPoints',
      text: {
        more: `${hp}, more than most at this danger. Tell them to bring sandwiches.`,
        same: `${hp}, about the same as most at this danger. Sound as a bell.`,
        less: `${hp}, less than most at this danger. This way up. Handle with care.`,
      }[tough],
      step: 2,
      fine: tough === 'same',
    },
  ];
}

export function lookOverMonster(m: Monster): MonsterRemark[] {
  const remarks: MonsterRemark[] = [];
  if (!m.name.trim()) {
    remarks.push({ id: 'nameless', text: 'It hasn’t got a name yet. I can’t put “Thing” on the label. I’ve used that one.', step: 1, fine: false });
  }
  remarks.push(actionsRemark(m));
  const lacksName = (parts: Part[]) => parts.some((p) => !p.name.trim());
  if (lacksName([...m.actions, ...m.bonusActions, ...m.reactions])) {
    remarks.push({ id: 'namelessPart', text: 'Something it does has no name yet. What do I shout when it does it?', step: 3, fine: false });
  }
  if (lacksName(m.traits)) {
    remarks.push({ id: 'namelessPart', text: 'Something special about it has no name yet. It deserves one.', step: 4, fine: false });
  }
  remarks.push(...hitRemarks(m), ...toughnessRemarks(m));
  const { hates } = m.shrugsOff;
  remarks.push(
    hates.length === 0
      ? { id: 'hates', text: 'There’s nothing that it can’t stand. Everybody has something. With me it’s soup.', step: 4, fine: false }
      : { id: 'hates', text: `It can’t stand ${hates.join(' or ')}. I’ll write that on the crate, very small.`, step: 4, fine: true },
  );
  const canWait = [...m.traits, ...m.actions, ...m.bonusActions, ...m.reactions].some((p) => p.often);
  if (DANGERS.indexOf(m.danger) >= BIG && !canWait) {
    remarks.push({
      id: 'moment',
      text: 'This dangerous, and nothing that needs a moment? Most of them have one big thing that they can’t do every turn.',
      step: 3,
      fine: false,
    });
  }
  return remarks;
}
