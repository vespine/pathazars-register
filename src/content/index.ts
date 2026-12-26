import type { Homebrew } from '../homebrew/model';
import type { ContentItem, Library } from '../rules/types';
import { armor } from './srd52/armor';
import { barbarian } from './srd52/barbarian';
import { berserker } from './srd52/berserker';
import { dwarf } from './srd52/dwarf';
import { grantedLanguages, languageChoice } from './srd52/languages';
import { skills } from './srd52/skills';
import { soldier } from './srd52/soldier';

export const MAX_LEVEL = 5;

/** The SRD content alone. Screens use `useLibrary`, which has his homebrew too. */
export const builtIn: Library = {
  species: [dwarf],
  classes: [barbarian],
  subclasses: [berserker],
  backgrounds: [soldier],
  armor,
  skills,
  common: [languageChoice],
  grantedLanguages,
};

/** The built-in items first, then homebrew by name. */
export function buildLibrary(homebrew: Homebrew[]): Library {
  const byName = (a: ContentItem, b: ContentItem) => a.name.localeCompare(b.name);
  return {
    ...builtIn,
    species: [...builtIn.species, ...homebrew.flatMap((h) => (h.kind === 'species' ? [h.item] : [])).sort(byName)],
    classes: [...builtIn.classes, ...homebrew.flatMap((h) => (h.kind === 'class' ? [h.item] : [])).sort(byName)],
    subclasses: [...builtIn.subclasses, ...homebrew.flatMap((h) => (h.kind === 'subclass' ? [h.item] : [])).sort(byName)],
    backgrounds: [...builtIn.backgrounds, ...homebrew.flatMap((h) => (h.kind === 'background' ? [h.item] : [])).sort(byName)],
  };
}
