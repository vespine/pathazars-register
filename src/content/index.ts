import type { Homebrew, HomebrewKind } from '../homebrew/model';
import { forSheet } from '../homebrew/onSheet';
import type { Library } from '../rules/types';
import { armor } from './srd52/shared/armor';
import { barbarian } from './srd52/classes/barbarian';
import { berserker } from './srd52/classes/berserker';
import { dwarf } from './srd52/species/dwarf';
import { grantedLanguages, languageChoice } from './srd52/shared/languages';
import { skills } from './srd52/shared/skills';
import { soldier } from './srd52/backgrounds/soldier';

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

type ItemOf<K extends HomebrewKind> = Extract<Homebrew, { kind: K }>['item'];

/** The homebrew of one kind, by name. */
const ofKind = <K extends HomebrewKind>(homebrew: Homebrew[], kind: K): ItemOf<K>[] =>
  homebrew
    .filter((h) => h.kind === kind)
    .map((h) => forSheet(h) as ItemOf<K>)
    .sort((a, b) => a.name.localeCompare(b.name));

/** The built-in items first, then homebrew by name. */
export function buildLibrary(homebrew: Homebrew[]): Library {
  return {
    ...builtIn,
    species: [...builtIn.species, ...ofKind(homebrew, 'species')],
    classes: [...builtIn.classes, ...ofKind(homebrew, 'class')],
    subclasses: [...builtIn.subclasses, ...ofKind(homebrew, 'subclass')],
    backgrounds: [...builtIn.backgrounds, ...ofKind(homebrew, 'background')],
  };
}
