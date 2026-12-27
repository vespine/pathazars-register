import { act, cleanup } from '@testing-library/preact';
import { afterEach } from 'vitest';

// Preact runs the clean-up of effects after the next paint, when Vitest may already have taken `window`
// away. `act` runs it now.
afterEach(() => act(() => cleanup()));

// jsdom has <dialog> but not its methods.
const dialog = HTMLDialogElement.prototype;
dialog.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
dialog.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute('open');
  this.dispatchEvent(new Event('close'));
};
