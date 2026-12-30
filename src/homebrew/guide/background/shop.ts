// The shop where he spends 50 GP. What he has bought is kept only as the text of the equipment choice, just
// as the included backgrounds have theirs: 'Dagger, Rope, 47 GP'.

import { LONGEST_NAME } from '../../model';
import type { Offer } from './offers';
import type { StoryTag } from './story';
import { TOOL_OFFERS } from './tools';

/** `price` is in whole GP. */
export interface Good extends Offer {
  price: number;
}

export const PURSE = 50;

const good = (id: string, name: string, price: number, about: string, ...tags: StoryTag[]): Good => ({ id, name, price, about, tags });

/** Prices are from SRD 5.2.1. What costs less than 1 GP is sold as several together. */
export const GOODS: Good[] = [
  good('dagger', 'Dagger', 2, 'Small and pointy. Stab with it, throw it, or peel an apple.', 'fighting', 'sneaking'),
  good('spear', 'Spear', 1, 'Poke with it or throw it. If you throw it, remember to fetch it.', 'fighting', 'wild'),
  good('shortbow', 'Shortbow', 25, 'For hitting things that are far away, which is the best place for them. It needs arrows.', 'fighting', 'wild'),
  good('arrows', '20 Arrows', 1, 'Not much use without a bow, but very good with one.', 'fighting', 'wild'),
  good('light-hammer', 'Light Hammer', 2, 'Bangs in nails, and can be thrown at whoever is laughing.', 'making', 'fighting'),
  good('iron-spikes', '10 Iron Spikes', 1, 'Hammer one in by a door to jam it shut. Good night, monsters!', 'making', 'sneaking', 'travel'),
  good('crowbar', 'Crowbar', 2, 'Opens things that don’t want to be opened.', 'sneaking', 'making'),
  good('shovel', 'Shovel', 2, 'Dig up treasure, or bury some.', 'making', 'wild'),
  good('ball-bearings', 'Ball Bearings', 1, 'Spill them on the floor and see who falls over.', 'sneaking', 'making'),
  good('grappling-hook', 'Grappling Hook', 2, 'Tie a rope to it, throw it at a ledge, and hope that it catches.', 'sneaking', 'travel'),
  good('rope', 'Rope', 1, 'For climbing, for tying things up, and for getting friends out of holes.', 'travel', 'sneaking', 'wild'),
  good('pouches', '2 Pouches', 1, 'One to show people, and one to keep your coins in.', 'people', 'sneaking'),
  good('hooded-lantern', 'Hooded Lantern', 5, 'A lamp with a hood. Pull it down when you hear footsteps. It burns oil.', 'travel', 'sneaking'),
  good('oil', 'Oil (10 flasks)', 1, 'Each one keeps a lantern lit for 6 hours.', 'travel'),
  good('candles', '100 Candles', 1, 'Read all night, or have a very big birthday.', 'books', 'magic', 'show'),
  good('book', 'Book', 25, 'A big fat one, about anything you like. Look things up in it and be right.', 'books', 'magic'),
  good('ink', 'Ink', 10, 'One small bottle. It can fill about 500 pages, or ruin one carpet.', 'books'),
  good('ink-pens', '50 Ink Pens', 1, 'You will lose 49 of them.', 'books'),
  good('parchment', 'Parchment (10 sheets)', 1, 'For letters, plans, and signs that say KEEP OUT.', 'books', 'magic'),
  good('map', 'Map', 1, 'Of one place that you know. Far fewer wrong turnings there.', 'travel', 'books', 'wild'),
  good('backpack', 'Backpack', 2, 'Holds 30 pounds of useful things, or one annoyed badger.', 'travel', 'wild'),
  good('travelers-clothes', 'Traveler’s Clothes', 2, 'Tough clothes for muddy roads and worse weather.', 'travel', 'people'),
  good('tent', 'Tent', 2, 'Sleeps two, if neither of them kicks.', 'wild', 'travel'),
  good('blankets', '2 Blankets', 1, 'One for you, and one for whoever is shivering.', 'care', 'wild'),
  good('waterskins', '5 Waterskins', 1, 'One each for the whole gang. Fill them before the desert.', 'care', 'travel', 'wild'),
  good('rations', '10 days of Rations', 5, 'Dried meat, dried fruit, nuts, and biscuits that could break a window.', 'wild', 'travel'),
  good('iron-pot', 'Iron Pot', 2, 'Makes stew for everyone. It is not a helmet, however much it looks like one.', 'care', 'making'),
  good('healers-kit', 'Healer’s Kit', 5, 'Saves a friend who has dropped to 0 Hit Points. It works ten times.', 'care', 'fighting'),
  good('bell', 'Bell', 1, 'Ding! They can hear it 60 feet away.', 'show', 'care'),
  good('costume', 'Costume', 5, 'Dress up as a guard, a duke or a ghost, and more people will fall for it.', 'show', 'sneaking'),
  good('fine-clothes', 'Fine Clothes', 15, 'Smart enough for a palace. Don’t spill anything.', 'people', 'show'),
  good('mirror', 'Mirror', 5, 'Check your hair, or peek round a corner.', 'show', 'sneaking', 'people'),
  good('perfume', 'Perfume', 5, 'Smell lovely for an hour. Strangers may be easier to talk round.', 'people', 'show'),
  good('robe', 'Robe', 1, 'Long and swishy. In the right colours, it gets you into places that keep others out.', 'magic', 'books'),
  good('holy-symbol', 'Holy Symbol', 5, 'The sign of a god. A Cleric or Paladin can cast spells with it.', 'magic', 'care'),
  good('wand', 'Arcane Focus (wand)', 10, 'A real wand! A Sorcerer, Warlock or Wizard can cast spells with it.', 'magic'),
  good('mistletoe', 'Druidic Focus (sprig of mistletoe)', 1, 'A twig, to most people. A Druid or Ranger can cast spells with it.', 'magic', 'wild'),
];

/** By tool id. The two that cost less than 1 GP are sold as several together. */
const TOOL_PRICES: Record<string, number | [several: string, price: number]> = {
  'alchemists-supplies': 50, 'brewers-supplies': 20, 'calligraphers-supplies': 10, 'carpenters-tools': 8,
  'cartographers-tools': 15, 'cobblers-tools': 5, 'cooks-utensils': 1, 'glassblowers-tools': 30, 'jewelers-tools': 25,
  'leatherworkers-tools': 5, 'masons-tools': 10, 'painters-supplies': 10, 'potters-tools': 10, 'smiths-tools': 20,
  'tinkers-tools': 50, 'weavers-tools': 1, 'woodcarvers-tools': 1,
  'disguise-kit': 25, 'forgery-kit': 15, 'herbalism-kit': 5, 'navigators-tools': 25, 'poisoners-kit': 50, 'thieves-tools': 25,
  dice: ['10 Gaming Sets (Dice)', 1], dragonchess: 1, 'playing-cards': ['2 Gaming Sets (Playing Cards)', 1], 'three-dragon-ante': 1,
  bagpipes: 30, drum: 6, dulcimer: 25, flute: 2, horn: 3, lute: 35, lyre: 30, 'pan-flute': 12, shawm: 2, viol: 30,
};

const TOOL_GOODS: Good[] = TOOL_OFFERS.flatMap((tool) => {
  const price = TOOL_PRICES[tool.id];
  if (price === undefined) return [];
  return Array.isArray(price) ? { ...tool, name: price[0], price: price[1] } : { ...tool, price };
});

const ALL = [...GOODS, ...TOOL_GOODS];
const BY_ID = new Map(ALL.map((g) => [g.id, g]));
const BY_NAME = new Map(ALL.map((g) => [g.name, g]));

export const goodWith = (id: string): Good | undefined => BY_ID.get(id);
export const goodCalled = (name: string): Good | undefined => BY_NAME.get(name);
/** An included tool, as the shop sells it. undefined if it costs more than he has. */
export const goodForTool = (toolId: string): Good | undefined => TOOL_GOODS.find((g) => g.id === toolId);

/** Ids of goods, in the order he bought them, and something of his own that costs nothing. */
export interface Pack {
  bought: string[];
  keepsake: string;
}

export const moneyLeft = ({ bought }: Pack): number => bought.reduce((left, id) => left - goodWith(id)!.price, PURSE);

export function packText(pack: Pack): string {
  const left = moneyLeft(pack);
  return [...pack.bought.map((id) => goodWith(id)!.name), pack.keepsake, left > 0 && `${left} GP`].filter(Boolean).join(', ');
}

/** null when the text isn't one that packText could have written, or could be of two packs. */
export function packOf(text: string): Pack | null {
  const found: Pack[] = [];
  // The coins at its end, or none when all of it is spent. Then those words may be his own.
  const bodies = new Set([text, text.replace(/(?:^|, )\d+ GP$/, '')]);
  for (const body of bodies) {
    const parts = body.split(', ');
    const bought: string[] = [];
    for (let i = 0; i <= parts.length; i++) {
      const pack = { bought: [...bought], keepsake: parts.slice(i).join(', ') };
      if (canBe(pack) && packText(pack) === text) found.push(pack);
      const next = parts[i] === undefined ? undefined : goodCalled(parts[i]!);
      if (!next || bought.includes(next.id)) break;
      bought.push(next.id);
    }
  }
  return found.length === 1 ? found[0]! : null;
}

/** Whether the shop's own fields could have made it: one line, no longer than its box holds. */
const canBe = (pack: Pack): boolean => moneyLeft(pack) >= 0 && pack.keepsake.length <= LONGEST_NAME && !/[\r\n]/.test(pack.keepsake);
