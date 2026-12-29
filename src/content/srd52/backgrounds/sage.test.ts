import { describe, expect, test } from 'vitest';
import { newCharacter } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive } from '../../../rules/derive';
import { builtIn } from '../../index';
import { choice } from '../../testHelpers';
import { magicInitiate } from '../shared/feats';
import { sage } from './sage';

describe('Sage', () => {
  test('grants skills, Calligrapher’s Supplies and Magic Initiate', () => {
    expect(sage).toMatchObject({ id: 'sage', name: 'Sage', skills: ['arcana', 'history'], tools: ['Calligrapher’s Supplies'] });
    expect(sage.features).toEqual([magicInitiate('wizard')]);
  });

  test('choices', () => {
    const boosts = choice(sage, 'ability-scores');
    expect(boosts).toMatchObject({ kind: 'abilityBoost', count: { 1: 3 }, maxEach: 2 });
    expect(boosts.options.map((o) => o.id)).toEqual(['con', 'int', 'wis']);
    expect(choice(sage, 'equipment').options.map((o) => [o.name, o.text])).toEqual([
      ['A', 'Quarterstaff, Calligrapher’s Supplies, Book (history), Parchment (8 sheets), Robe, 8 GP'],
      ['B', '50 GP'],
    ]);
  });

  test('a Human Sage can be a Magic Initiate of another list too', () => {
    const c = {
      ...newCharacter(), speciesId: 'human', backgroundId: 'sage',
      choices: {
        'human:versatile': ['magic-initiate-druid'],
        'human:versatile/magic-initiate-druid/cantrips': ['druidcraft', 'guidance'],
        'human:versatile/magic-initiate-druid/spellcasting-ability': ['wis'],
        'sage:cantrips': ['light', 'mage-hand'], 'sage:level-1-spell': ['sleep'], 'sage:spellcasting-ability': ['int'],
      },
    };
    expect(derive(c, builtIn).spells.map((s) => [s.spell.id, s.from, s.ability])).toEqual([
      ['druidcraft', 'Magic Initiate (Druid)', 'wis'], ['guidance', 'Magic Initiate (Druid)', 'wis'],
      ['light', 'Magic Initiate (Wizard)', 'int'], ['mage-hand', 'Magic Initiate (Wizard)', 'int'],
      ['sleep', 'Magic Initiate (Wizard)', 'int'],
    ]);
  });

  test('a copy can be opened again', () => {
    expect(parseHomebrew(copyOf('background', sage)).ok).toBe(true);
  });
});
