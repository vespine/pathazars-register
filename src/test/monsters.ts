import { newMonster, type Monster } from '../monsters/model';

const AT = '2026-01-01T00:00:00.000Z';

/** A harmless puddle, with next to nothing filled in. */
export const soggyBottom = (change: Partial<Monster> = {}): Monster => ({
  ...newMonster(), id: 'mon-soggy', createdAt: AT, updatedAt: AT, name: 'Soggy Bottom', type: 'Ooze', size: 'Small', danger: '0',
  ...change,
});

/** A skeleton crocodile, with a bit of everything. */
export const clatterjaw = (change: Partial<Monster> = {}): Monster => ({
  ...newMonster(),
  id: 'mon-clatter',
  createdAt: AT,
  updatedAt: AT,
  name: 'Clatterjaw',
  look: 'All teeth and no lunch.',
  pitch: 'One careful owner.',
  secret: { truth: 'It is held together by string.', tell: 'It rattles.', wants: 'Its left foot.' },
  size: 'Large',
  type: 'Undead',
  danger: '5',
  nudges: { tough: 1, hits: 0, armor: -1 },
  own: { armorClass: 14, hitPoints: '12d10 + 24', scores: { str: 18 }, attacks: 2 },
  speeds: { walk: 20, swim: 40 },
  shrugsOff: { resists: ['Piercing'], immune: ['Poison'], hates: ['Bludgeoning'], conditions: ['Poisoned'] },
  skills: ['stealth', 'perception'],
  senses: 'Darkvision 60 ft.',
  languages: 'None',
  traits: [{ id: 'bones', name: 'Loose Bones', text: 'It fits through any gap.' }],
  actions: [
    {
      id: 'bite', name: 'Bite', text: '',
      attack: { kind: 'melee', damageType: 'Piercing', share: 'big', own: { toHit: 9, dice: '2d10 + 4' }, reach: 5 },
    },
    {
      id: 'rattle', name: 'Rattle', text: 'Very loud.', often: 'recharge',
      attack: { kind: 'area', damageType: 'Thunder', share: 'usual', area: { shape: 'cone', feet: 15 }, save: 'con' },
    },
  ],
  bonusActions: [{ id: 'dive', name: 'Dive', text: 'It hides.', often: 'three' }],
  reactions: [{ id: 'snap', name: 'Snap', text: 'It snaps back.', often: 'once' }],
  ...change,
});

/** A chest that isn't. */
export const misterLid = (change: Partial<Monster> = {}): Monster => ({
  ...newMonster(), id: 'mon-lid', createdAt: AT, updatedAt: AT, name: 'Mister Lid', type: 'Construct', danger: '2',
  secret: { truth: 'It is not a chest.', tell: 'It breathes.', wants: 'Fingers.' },
  ...change,
});
