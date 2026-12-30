import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CREATURE_TYPES, type CreatureType } from '../../monsters/model';
import { FIGURES } from '../home/figures';
import { MONSTER_FIGURES, type MonsterShadowId } from './figures';
import { shadowOf } from './shadows';

const EXPECTED: Record<CreatureType, MonsterShadowId | 'traveller'> = {
  Aberration: 'other', Beast: 'beast', Celestial: 'other', Construct: 'golem', Dragon: 'dragon', Elemental: 'other', Fey: 'other',
  Fiend: 'other', Giant: 'giant', Humanoid: 'traveller', Monstrosity: 'beast', Ooze: 'blob', Plant: 'plant', Undead: 'undead',
};
const figure = (id: MonsterShadowId | 'traveller') => (id === 'traveller' ? FIGURES.traveller : MONSTER_FIGURES[id]);

it('has a figure for every type', () => {
  for (const type of CREATURE_TYPES) expect(shadowOf({ type, speeds: { walk: 30 } }), type).toBe(figure(EXPECTED[type]));
});

it('has a bird for a Beast or Monstrosity that flies, and no other', () => {
  for (const type of CREATURE_TYPES) {
    const flying = EXPECTED[type] === 'beast' ? 'bird' : EXPECTED[type];
    expect(shadowOf({ type, speeds: { walk: 10, fly: 60 } }), type).toBe(figure(flying));
  }
});

it('has a colour for every tone', () => {
  const css = readFileSync('src/styles/catalogue.css', 'utf8');
  const tones = new Set([...Object.values(MONSTER_FIGURES), FIGURES.traveller].flat().map(([tone]) => tone));
  expect([...tones].filter((tone) => !new RegExp(`\\.${tone}\\b`).test(css))).toEqual([]);
});
