import { expect, test } from 'vitest';
import { skills } from './skills';

test('has 18 skills', () => {
  expect(skills).toHaveLength(18);
  expect(skills.find((s) => s.id === 'animal-handling')).toEqual({
    id: 'animal-handling', name: 'Animal Handling', ability: 'wis',
  });
});
