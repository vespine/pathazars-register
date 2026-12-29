import type { Homebrew, HomebrewKind } from '../homebrew/model';
import { forSheet } from '../homebrew/onSheet';
import type { Library } from '../rules/types';
import { acolyte } from './srd52/backgrounds/acolyte';
import { criminal } from './srd52/backgrounds/criminal';
import { sage } from './srd52/backgrounds/sage';
import { soldier } from './srd52/backgrounds/soldier';
import { barbarian, berserker } from './srd52/classes/barbarian';
import { bard, lore } from './srd52/classes/bard';
import { cleric, life } from './srd52/classes/cleric';
import { druid, land } from './srd52/classes/druid';
import { champion, fighter } from './srd52/classes/fighter';
import { monk, openHand } from './srd52/classes/monk';
import { devotion, paladin } from './srd52/classes/paladin';
import { hunter, ranger } from './srd52/classes/ranger';
import { rogue, thief } from './srd52/classes/rogue';
import { draconic, sorcerer } from './srd52/classes/sorcerer';
import { fiend, warlock } from './srd52/classes/warlock';
import { evoker, wizard } from './srd52/classes/wizard';
import { armor } from './srd52/shared/armor';
import { grantedLanguages, languageChoice } from './srd52/shared/languages';
import { skills } from './srd52/shared/skills';
import { dragonborn } from './srd52/species/dragonborn';
import { dwarf } from './srd52/species/dwarf';
import { elf } from './srd52/species/elf';
import { gnome } from './srd52/species/gnome';
import { goliath } from './srd52/species/goliath';
import { halfling } from './srd52/species/halfling';
import { human } from './srd52/species/human';
import { orc } from './srd52/species/orc';
import { tiefling } from './srd52/species/tiefling';
import { spells } from './srd52/spells';

export const MAX_LEVEL = 20;

/** The SRD content alone. Screens use `useLibrary`, which has his homebrew too. */
export const builtIn: Library = {
  species: [dragonborn, dwarf, elf, gnome, goliath, halfling, human, orc, tiefling],
  classes: [barbarian, bard, cleric, druid, fighter, monk, paladin, ranger, rogue, sorcerer, warlock, wizard],
  subclasses: [berserker, champion, devotion, draconic, evoker, fiend, hunter, land, life, lore, openHand, thief],
  backgrounds: [acolyte, criminal, sage, soldier],
  armor,
  spells,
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
