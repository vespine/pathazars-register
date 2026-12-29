import type { Option } from '../../../rules/types';

export const artisansTools: Option[] = [
  { id: 'alchemists-supplies', name: 'Alchemist’s Supplies' },
  { id: 'brewers-supplies', name: 'Brewer’s Supplies' },
  { id: 'calligraphers-supplies', name: 'Calligrapher’s Supplies' },
  { id: 'carpenters-tools', name: 'Carpenter’s Tools' },
  { id: 'cartographers-tools', name: 'Cartographer’s Tools' },
  { id: 'cobblers-tools', name: 'Cobbler’s Tools' },
  { id: 'cooks-utensils', name: 'Cook’s Utensils' },
  { id: 'glassblowers-tools', name: 'Glassblower’s Tools' },
  { id: 'jewelers-tools', name: 'Jeweler’s Tools' },
  { id: 'leatherworkers-tools', name: 'Leatherworker’s Tools' },
  { id: 'masons-tools', name: 'Mason’s Tools' },
  { id: 'painters-supplies', name: 'Painter’s Supplies' },
  { id: 'potters-tools', name: 'Potter’s Tools' },
  { id: 'smiths-tools', name: 'Smith’s Tools' },
  { id: 'tinkers-tools', name: 'Tinker’s Tools' },
  { id: 'weavers-tools', name: 'Weaver’s Tools' },
  { id: 'woodcarvers-tools', name: 'Woodcarver’s Tools' },
];

const instrument = (id: string, name: string): Option => ({ id, name: `Musical Instrument (${name})` });

export const musicalInstruments: Option[] = [
  instrument('bagpipes', 'Bagpipes'),
  instrument('drum', 'Drum'),
  instrument('dulcimer', 'Dulcimer'),
  instrument('flute', 'Flute'),
  instrument('horn', 'Horn'),
  instrument('lute', 'Lute'),
  instrument('lyre', 'Lyre'),
  instrument('pan-flute', 'Pan Flute'),
  instrument('shawm', 'Shawm'),
  instrument('viol', 'Viol'),
];

const gamingSet = (id: string, name: string): Option => ({ id, name: `Gaming Set (${name})` });

export const gamingSets: Option[] = [
  gamingSet('dice', 'Dice'),
  gamingSet('dragonchess', 'Dragonchess'),
  gamingSet('playing-cards', 'Playing Cards'),
  gamingSet('three-dragon-ante', 'Three-Dragon Ante'),
];

export const otherTools: Option[] = [
  { id: 'disguise-kit', name: 'Disguise Kit' },
  { id: 'forgery-kit', name: 'Forgery Kit' },
  { id: 'herbalism-kit', name: 'Herbalism Kit' },
  { id: 'navigators-tools', name: 'Navigator’s Tools' },
  { id: 'poisoners-kit', name: 'Poisoner’s Kit' },
  { id: 'thieves-tools', name: 'Thieves’ Tools' },
];

export const allTools: Option[] = [...artisansTools, ...otherTools, ...gamingSets, ...musicalInstruments];
