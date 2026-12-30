import { builtIn } from '../../../content';
import { offersOf, type Offer } from './offers';

export const SKILL_OFFERS: Offer[] = offersOf(builtIn.skills, {
  acrobatics: ['Walk a tightrope, or land on your feet when the chair breaks.', 'show', 'sneaking'],
  'animal-handling': ['Calm a scared horse, or talk a goose out of chasing you.', 'wild', 'care', 'travel'],
  arcana: ['Know what that spell was, and why the ring is glowing.', 'magic', 'books'],
  athletics: ['Jump further, climb higher and swim where the water is rough.', 'fighting', 'wild', 'travel'],
  deception: ['Tell a whopping great lie with a straight face.', 'sneaking', 'people', 'show'],
  history: ['Remember who fought whom, and which king had the silly hat.', 'books'],
  insight: ['Tell when somebody is fibbing, or sad and hiding it.', 'people', 'care'],
  intimidation: ['Get your way by being scary. A good glare helps.', 'fighting', 'people'],
  investigation: ['Dig an answer out of dusty books, or work out how a strange machine works.', 'books', 'making'],
  medicine: ['Find out what is making someone ill, or what finished them off.', 'care'],
  nature: ['Know which berries are lunch and which are a big mistake.', 'wild'],
  perception: ['Spot, hear or smell the thing that everyone else missed.', 'wild', 'sneaking', 'fighting', 'travel'],
  performance: ['Act, dance, play a tune, or tell a story that people stay for.', 'show'],
  persuasion: ['Bring people round by being nice about it.', 'people', 'care'],
  religion: ['Know which god is which, and what all the candles are for.', 'magic', 'books'],
  'sleight-of-hand': ['Pick a pocket, or make a coin vanish up your sleeve.', 'sneaking', 'show'],
  stealth: ['Creep past without being seen or heard.', 'sneaking', 'wild'],
  survival: ['Follow tracks, find supper in the woods, and find the way home.', 'wild', 'travel'],
});
