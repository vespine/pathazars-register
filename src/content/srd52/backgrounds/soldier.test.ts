import { describe, expect, test } from 'vitest';
import { choice } from '../../testHelpers';
import { soldier } from './soldier';

describe('Soldier', () => {
  test('grants skills and Savage Attacker', () => {
    expect(soldier).toMatchObject({ id: 'soldier', skills: ['athletics', 'intimidation'], tools: [] });
    expect(soldier.features.map((f) => [f.level, f.name])).toEqual([[1, 'Savage Attacker']]);
  });

  test('choices', () => {
    const boosts = choice(soldier, 'ability-scores');
    expect(boosts).toMatchObject({ kind: 'abilityBoost', count: { 1: 3 }, maxEach: 2 });
    expect(boosts.options.map((o) => o.id)).toEqual(['str', 'dex', 'con']);
    const gaming = choice(soldier, 'gaming-set');
    expect(gaming).toMatchObject({ kind: 'tool', count: { 1: 1 } });
    expect(gaming.options.map((o) => o.id)).toEqual(['dice', 'dragonchess', 'playing-cards', 'three-dragon-ante']);
    const equipment = choice(soldier, 'equipment');
    expect(equipment.kind).toBe('equipment');
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Spear, Shortbow, 20 Arrows, Gaming Set, Healer’s Kit, Quiver, Traveler’s Clothes, 14 GP'],
      ['B', '50 GP'],
    ]);
  });
});
