import { expect, test } from 'vitest';
import { names } from '../../testHelpers';
import { grantedLanguages, languageChoice, rareLanguages } from './languages';

test('every character knows Common and chooses 2 standard languages', () => {
  expect(grantedLanguages).toEqual(['Common']);
  expect(languageChoice).toMatchObject({ id: 'languages', kind: 'language', count: { 1: 2 } });
  expect(names(languageChoice)).toEqual([
    'Common Sign Language', 'Draconic', 'Dwarvish', 'Elvish', 'Giant', 'Gnomish', 'Goblin', 'Halfling', 'Orc',
  ]);
});

test('lists the rare languages', () => {
  expect(rareLanguages.map((o) => o.name)).toEqual([
    'Abyssal', 'Celestial', 'Deep Speech', 'Druidic', 'Infernal', 'Primordial', 'Sylvan', 'Thieves’ Cant',
    'Undercommon',
  ]);
});
