import type { Library } from '../rules/types';
import { armor } from './srd52/armor';
import { barbarian } from './srd52/barbarian';
import { berserker } from './srd52/berserker';
import { dwarf } from './srd52/dwarf';
import { grantedLanguages, languageChoice } from './srd52/languages';
import { skills } from './srd52/skills';
import { soldier } from './srd52/soldier';

export const MAX_LEVEL = 5;

export const library: Library = {
  species: [dwarf],
  classes: [barbarian],
  subclasses: [berserker],
  backgrounds: [soldier],
  armor,
  skills,
  common: [languageChoice],
  grantedLanguages,
};
