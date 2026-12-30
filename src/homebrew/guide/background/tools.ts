import { allTools } from '../../../content/srd52/shared/tools';
import { offersOf, type Offer } from './offers';

export const TOOL_OFFERS: Offer[] = offersOf(allTools, {
  'alchemists-supplies': ['Bottles that bubble. Find out what a strange powder is, or start a fire with it.', 'magic', 'making', 'books'],
  'brewers-supplies': ['For making ale, and for telling when somebody has poisoned yours.', 'making', 'people'],
  'calligraphers-supplies': ['Lovely curly writing that is very hard to fake.', 'books', 'magic'],
  'carpenters-tools': ['Build a ladder or a chest, or get a stuck door open.', 'making'],
  'cartographers-tools': ['Draw a map, so that nobody has to ask the way.', 'travel', 'books', 'wild'],
  'cobblers-tools': ['Fix up a pair of shoes so well that it is harder to fall over in them.', 'making', 'travel'],
  'cooks-utensils': ['For making something tasty, or telling that it has gone bad.', 'making', 'care'],
  'glassblowers-tools': ['Blow hot glass into bottles, and tell what an empty one had in it yesterday.', 'making'],
  'jewelers-tools': ['Make things that sparkle, and know what a gem is really worth.', 'making', 'people'],
  'leatherworkers-tools': ['Make a bag, a quiver or a whip, with a fancy pattern on it.', 'making', 'wild'],
  'masons-tools': ['Chisel your name into a wall, or a hole.', 'making'],
  'painters-supplies': ['Paint what you saw, so well that everyone knows who it is.', 'show', 'making'],
  'potters-tools': ['Make a jug, or work out what was in somebody else’s.', 'making'],
  'smiths-tools': ['Hammer hot iron into swords, armour and the odd bucket.', 'making', 'fighting'],
  'tinkers-tools': ['Build a tiny gadget out of junk. It falls to bits a minute later, but what a minute!', 'making'],
  'weavers-tools': ['Make a robe or a rope, or mend the hole in your trousers.', 'making', 'care'],
  'woodcarvers-tools': ['Whittle arrows, a walking stick or a small wooden duck.', 'making', 'wild'],
  'disguise-kit': ['Face paint and false noses. Look like somebody else by teatime.', 'sneaking', 'show'],
  'forgery-kit': ['Copy somebody’s handwriting, or the wax seal on their letters.', 'sneaking', 'books'],
  'herbalism-kit': ['Know one leaf from another, and brew a potion that heals.', 'care', 'wild', 'magic'],
  'navigators-tools': ['Look at the stars and say where you are, even in the middle of the sea.', 'travel'],
  'poisoners-kit': ['Spot poison before anyone drinks it. Or make some. Nobody is asking.', 'sneaking'],
  'thieves-tools': ['Open a lock without its key, or stop a trap from going off.', 'sneaking'],
  dice: ['Win a game, and notice when someone else is a bit too lucky.', 'fighting', 'people'],
  dragonchess: ['Hours of deep thought. You look clever even when you are losing.', 'books', 'people'],
  'playing-cards': ['Know a good hand, and spot the ace up somebody’s sleeve.', 'people', 'sneaking', 'fighting'],
  'three-dragon-ante': ['A game for people who like dragons, but not close up.', 'people', 'travel'],
  bagpipes: ['Very, very loud. Everyone will know that you have been practising.', 'show', 'fighting'],
  drum: ['Keep a whole army in step, or give it a headache.', 'show', 'fighting'],
  dulcimer: ['Strings that you tap with little hammers. It sounds like rain on a tin roof.', 'show'],
  flute: ['Small and sweet, and it fits up a sleeve.', 'show', 'wild'],
  horn: ['One good toot, and the next valley knows you are coming.', 'show', 'wild', 'fighting'],
  lute: ['For love songs, and for rude songs about the king.', 'show', 'travel'],
  lyre: ['Pluck it while you tell a long, sad story.', 'show', 'magic'],
  'pan-flute': ['A row of pipes to puff on. Goats seem to like it.', 'show', 'wild'],
  shawm: ['Like an oboe with a bad temper. Nobody sleeps through it.', 'show'],
  viol: ['You play it with a bow. Not the kind that shoots arrows.', 'show', 'people'],
});

const plain = (name: string): string => name.trim().toLowerCase().replaceAll('\'', '’');
const BY_NAME = new Map(TOOL_OFFERS.map((t) => [plain(t.name), t]));

/** The included tool with this name, whichever apostrophe and capitals he typed. */
export const toolCalled = (name: string): Offer | undefined => BY_NAME.get(plain(name));
