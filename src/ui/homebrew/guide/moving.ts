// Going from step to step, so that the guide's own buttons and the tablet's Back button agree.

import { useLayoutEffect } from 'preact/hooks';
import { editHref } from '../../useRoute';
import { featureId } from '../FeatureEditor';

export function goNext(href: string): void {
  location.hash = href;
  // Marks the new entry, so that Back can return to the one before it.
  history.replaceState({ guideNext: true }, '');
}

/** As the tablet's button does, if Next brought him here. Otherwise the step before is somewhere new to go. */
export function goBack(href: string): void {
  if ((history.state as { guideNext?: true } | null)?.guideNext) history.back();
  else location.hash = href;
}

let part: string | null = null;

/** Opens the whole form, by its address, at the element with this id. */
export function openFormAt(href: string, elementId: string): void {
  part = elementId;
  location.hash = href;
}

/** The same, for one of the traits or feats of homebrew. */
export const goToTrait = (itemId: string, id: string): void => openFormAt(editHref(itemId), featureId({ id }));

/** For the form: moves to the part that it was opened at, if any. Once only. */
export function useOpenAtPart(): void {
  useLayoutEffect(() => {
    const target = part && document.getElementById(part);
    part = null;
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.(); // jsdom has none
  }, []);
}
