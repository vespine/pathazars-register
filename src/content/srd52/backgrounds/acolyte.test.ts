import { describe, expect, test } from 'vitest';
import { newCharacter } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive } from '../../../rules/derive';
import { builtIn } from '../../index';
import { choice } from '../../testHelpers';
import { magicInitiate } from '../shared/feats';
import { acolyte } from './acolyte';

describe('Acolyte', () => {
  test('grants skills, Calligrapher’s Supplies and Magic Initiate', () => {
    expect(acolyte).toMatchObject({ id: 'acolyte', name: 'Acolyte', skills: ['insight', 'religion'], tools: ['Calligrapher’s Supplies'] });
    expect(acolyte.features).toEqual([magicInitiate('cleric')]);
  });

  test('choices', () => {
    const boosts = choice(acolyte, 'ability-scores');
    expect(boosts).toMatchObject({ kind: 'abilityBoost', count: { 1: 3 }, maxEach: 2 });
    expect(boosts.options.map((o) => o.id)).toEqual(['int', 'wis', 'cha']);
    expect(choice(acolyte, 'equipment').options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Calligrapher’s Supplies, Book (prayers), Holy Symbol, Parchment (10 sheets), Robe, 8 GP'],
      ['B', '50 GP'],
    ]);
  });

  test('an Acolyte Wizard has two abilities for two sets of spells', () => {
    const c = {
      ...newCharacter(), classId: 'wizard', backgroundId: 'acolyte',
      baseScores: { str: 10, dex: 10, con: 10, int: 16, wis: 14, cha: 10 },
      choices: {
        'acolyte:cantrips': ['guidance', 'light'], 'acolyte:level-1-spell': ['bless'], 'acolyte:spellcasting-ability': ['wis'],
        'wizard:cantrips': ['fire-bolt'], 'wizard:spellbook': ['sleep'], 'wizard:prepared': ['sleep'],
      },
    };
    const { spells } = derive(c, builtIn);
    expect(spells.map((s) => [s.spell.id, s.ability, s.dc])).toEqual([
      ['fire-bolt', 'int', 13], ['guidance', 'wis', 12], ['light', 'wis', 12], ['bless', 'wis', 12], ['sleep', 'int', 13],
    ]);
    expect(spells.find((s) => s.spell.id === 'bless')!.free).toEqual({
      key: 'acolyte:level-1-spell/free-bless', max: 1, used: 0, shortRest: 0, longRest: 'all',
    });
    // Still to choose, his ability isn't the Wizard's.
    const undecided = derive({ ...c, choices: { ...c.choices, 'acolyte:spellcasting-ability': [] } }, builtIn);
    expect(undecided.spells.find((s) => s.spell.id === 'bless')!.ability).toBeNull();
  });

  test('a copy can be opened again', () => {
    expect(parseHomebrew(copyOf('background', acolyte)).ok).toBe(true);
  });
});
