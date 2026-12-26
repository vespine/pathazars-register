import { render, screen } from '@testing-library/preact';
import { expect, test } from 'vitest';
import { App } from './App';

test('opens on the register, under its full title', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: "Pathazar's Register of Adventurers" })).toBeDefined();
  expect(screen.getByText('Kept by Pathazar the Unpostponed, Frog of the Post')).toBeDefined();
  expect(screen.getByText('Sign clearly. Mind the damp.')).toBeDefined();
});
