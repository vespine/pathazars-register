// The spells of SRD 5.2.1, by name. The text is as printed, so spells.json is not for editing by hand.
import type { Spell } from '../../rules/types';
import json from './spells.json';

export const spells = json as Spell[];
