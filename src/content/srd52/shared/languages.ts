import type { Choice } from '../../../rules/types';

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
