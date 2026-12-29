// Going from step to step, so that the guide's own buttons and the tablet's Back button agree.

import { editHref, guideHref, HOMEBREW_HREF, type GuideStep } from '../../useRoute';

/** Slower than this, two taps are meant. The browser goes on counting them as a double tap for longer. */
const DOUBLE_TAP_MS = 300;
let last: { target: EventTarget | null; at: number } = { target: null, at: 0 };

/** Leaves out the second half of a double tap, which would skip a step, or take off what was just added. */
export const onTap = (act: () => void) => (e: MouseEvent) => {
  // The browser also counts quick taps on two things that were in the same place, and those are meant.
  const again = e.detail > 1 && e.currentTarget === last.target && e.timeStamp - last.at < DOUBLE_TAP_MS;
  last = { target: e.currentTarget, at: e.timeStamp };
  if (!again) act();
};

export function goNext(id: string, step: GuideStep): void {
  location.hash = guideHref(id, step + 1);
  // Marks the new entry, so that Back can return to the one before it.
  history.replaceState({ guideNext: true }, '');
}

/** As the tablet's button does, if Next brought him here. Otherwise the step before is somewhere new to go. */
export function goBack(id: string, step: GuideStep): void {
  if ((history.state as { guideNext?: true } | null)?.guideNext) history.back();
  else location.hash = step === 1 ? HOMEBREW_HREF : guideHref(id, step - 1);
}

let trait: string | null = null;

/** Opens the whole form at one of its traits. */
export function goToTrait(speciesId: string, featureId: string): void {
  trait = featureId;
  location.hash = editHref(speciesId);
}

/** The trait that the form should open at. Once only. */
export function takeTrait(): string | null {
  const was = trait;
  trait = null;
  return was;
}
