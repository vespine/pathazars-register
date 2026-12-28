import { expect, test } from 'vitest';
import type { Choice } from '../rules/types';
import { pickedText } from './format';

const picked = (kind: Choice['kind'], text: string) =>
  pickedText({
    key: 'k', count: 1, chosen: ['a'], unavailable: [], held: [],
    choice: { id: 'c', label: 'C', count: { 1: 1 }, kind, options: [{ id: 'a', name: 'A', text }] },
  });

test('the text of a pick is given only if it is short, though equipment may be longer', () => {
  expect(picked('plain', 'x'.repeat(40))).toBe(`A (${'x'.repeat(40)})`);
  expect(picked('plain', 'x'.repeat(41))).toBe('A');
  expect(picked('equipment', 'x'.repeat(300))).toBe('x'.repeat(300));
  expect(picked('equipment', 'x'.repeat(301))).toBe('A');
});
