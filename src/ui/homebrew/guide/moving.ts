// Going from step to step, so that the guide's own buttons and the tablet's Back button agree.

import { editHref, guideHref, HOMEBREW_HREF, type GuideStep } from '../../useRoute';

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

/** Opens the whole form at one of its traits or feats. */
export function goToTrait(itemId: string, featureId: string): void {
  trait = featureId;
  location.hash = editHref(itemId);
}

/** The trait that the form should open at. Once only. */
export function takeTrait(): string | null {
  const was = trait;
  trait = null;
  return was;
}
