import { expect, test } from 'vitest';
import { skillOptions, skills } from './skills';

test('has 18 skills', () => {
  expect(skills).toHaveLength(18);
  expect(skills.find((s) => s.id === 'animal-handling')).toEqual({
    id: 'animal-handling', name: 'Animal Handling', ability: 'wis',
  });
});

test('skillOptions offers the named skills, or all of them when none are named', () => {
  expect(skillOptions('stealth', 'arcana')).toEqual([{ id: 'arcana', name: 'Arcana' }, { id: 'stealth', name: 'Stealth' }]);
  expect(skillOptions().map((o) => o.id)).toEqual(skills.map((s) => s.id));
});
