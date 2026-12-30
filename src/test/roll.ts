import { fireEvent, screen, within } from '@testing-library/preact';

/** Opens the ⋯ box of this character's poster. */
export const openMenu = (name: string) => fireEvent.click(screen.getByRole('button', { name: `More for ${name}` }));

/** Taps an action in the ⋯ box of this character's poster. */
export async function choose(name: string, action: string) {
  await openMenu(name);
  await fireEvent.click(within(screen.getByRole('dialog', { name })).getByRole('button', { name: action }));
}
