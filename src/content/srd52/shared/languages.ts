import type { Choice, Option } from '../../../rules/types';

/** Every player character knows these. */
export const grantedLanguages = ['Common'];

export const languageChoice: Choice = {
  id: 'languages',
  label: 'Languages',
  count: { 1: 2 },
  kind: 'language',
  options: [
    { id: 'common-sign-language', name: 'Common Sign Language' },
    { id: 'draconic', name: 'Draconic' },
    { id: 'dwarvish', name: 'Dwarvish' },
    { id: 'elvish', name: 'Elvish' },
    { id: 'giant', name: 'Giant' },
    { id: 'gnomish', name: 'Gnomish' },
    { id: 'goblin', name: 'Goblin' },
    { id: 'halfling', name: 'Halfling' },
    { id: 'orc', name: 'Orc' },
  ],
};

/** Secret or planar languages, which only some features teach. */
export const rareLanguages: Option[] = [
  { id: 'abyssal', name: 'Abyssal' },
  { id: 'celestial', name: 'Celestial' },
  { id: 'deep-speech', name: 'Deep Speech' },
  { id: 'druidic', name: 'Druidic' },
  { id: 'infernal', name: 'Infernal' },
  { id: 'primordial', name: 'Primordial' },
  { id: 'sylvan', name: 'Sylvan' },
  { id: 'thieves-cant', name: 'Thieves’ Cant' },
  { id: 'undercommon', name: 'Undercommon' },
];
