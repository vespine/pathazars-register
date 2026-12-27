import { describe, expect, test } from 'vitest';
import { newCharacter } from '../../../character/model';
import { derive } from '../../../rules/derive';
import { builtIn } from '../../index';
import { choice } from '../../testHelpers';
import { alert } from '../shared/feats';
import { criminal } from './criminal';

describe('Criminal', () => {
  test('grants skills, Thieves’ Tools and Alert', () => {
    expect(criminal).toMatchObject({
      id: 'criminal', name: 'Criminal', skills: ['sleight-of-hand', 'stealth'], tools: ['Thieves’ Tools'],
    });
    expect(criminal.features).toEqual([alert]);
  });

  test('choices', () => {
    const boosts = choice(criminal, 'ability-scores');
    expect(boosts).toMatchObject({ kind: 'abilityBoost', count: { 1: 3 }, maxEach: 2 });
    expect(boosts.options.map((o) => o.id)).toEqual(['dex', 'con', 'int']);
    const equipment = choice(criminal, 'equipment');
    expect(equipment.kind).toBe('equipment');
    expect(equipment.options.map((o) => [o.name, o.text])).toEqual([
      ['A', '2 Daggers, Thieves’ Tools, Crowbar, 2 Pouches, Traveler’s Clothes, 16 GP'],
      ['B', '50 GP'],
    ]);
  });

  test('Alert adds the Proficiency Bonus to Initiative', () => {
    const initiative = (level: number) =>
      derive(
        {
          ...newCharacter(), level, backgroundId: 'criminal',
          baseScores: { str: 10, dex: 16, con: 10, int: 10, wis: 10, cha: 10 },
        },
        builtIn,
      ).initiative;
    expect(initiative(1)).toBe(5);
    expect(initiative(5)).toBe(6);
  });
});
