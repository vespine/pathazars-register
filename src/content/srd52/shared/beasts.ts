import type { Option } from '../../../rules/types';

/** The Druid level from which a form may have this Challenge Rating, from the Beast Shapes table. */
const LEVEL_FOR = { '0': 2, '1/8': 2, '1/4': 2, '1/2': 4, '1': 8 };
/** The Druid level from which a form may have a Fly Speed. */
const LEVEL_TO_FLY = 8;
const FLIES = true;

const beast = (name: string, rating: keyof typeof LEVEL_FOR, flies = false): Option => ({
  id: name.toLowerCase().replaceAll(' ', '-'),
  name,
  text: `CR ${rating}${flies ? ', Fly Speed' : ''}`,
  level: flies ? LEVEL_TO_FLY : LEVEL_FOR[rating],
});

/**
 * The forms for Wild Shape: the Beasts under "Animals" in the SRD, up to Challenge Rating 1. The swarms
 * aren't here, as a form is "an animal". Their ids come from their names, so neither may ever change.
 */
export const beasts: Option[] = [
  beast('Ape', '1/2'),
  beast('Baboon', '0'),
  beast('Badger', '0'),
  beast('Bat', '0', FLIES),
  beast('Black Bear', '1/2'),
  beast('Blood Hawk', '1/8', FLIES),
  beast('Boar', '1/4'),
  beast('Brown Bear', '1'),
  beast('Camel', '1/8'),
  beast('Cat', '0'),
  beast('Constrictor Snake', '1/4'),
  beast('Crab', '0'),
  beast('Crocodile', '1/2'),
  beast('Deer', '0'),
  beast('Dire Wolf', '1'),
  beast('Draft Horse', '1/4'),
  beast('Eagle', '0', FLIES),
  beast('Elk', '1/4'),
  beast('Frog', '0'),
  beast('Giant Badger', '1/4'),
  beast('Giant Bat', '1/4', FLIES),
  beast('Giant Centipede', '1/4'),
  beast('Giant Crab', '1/8'),
  beast('Giant Fire Beetle', '0'),
  beast('Giant Frog', '1/4'),
  beast('Giant Goat', '1/2'),
  beast('Giant Hyena', '1'),
  beast('Giant Lizard', '1/4'),
  beast('Giant Octopus', '1'),
  beast('Giant Rat', '1/8'),
  beast('Giant Seahorse', '1/2'),
  beast('Giant Spider', '1'),
  beast('Giant Toad', '1'),
  beast('Giant Venomous Snake', '1/4'),
  beast('Giant Wasp', '1/2', FLIES),
  beast('Giant Weasel', '1/8'),
  beast('Giant Wolf Spider', '1/4'),
  beast('Goat', '0'),
  beast('Hawk', '0', FLIES),
  beast('Hyena', '0'),
  beast('Jackal', '0'),
  beast('Lion', '1'),
  beast('Lizard', '0'),
  beast('Mastiff', '1/8'),
  beast('Mule', '1/8'),
  beast('Octopus', '0'),
  beast('Owl', '0', FLIES),
  beast('Panther', '1/4'),
  beast('Piranha', '0'),
  beast('Pony', '1/8'),
  beast('Pteranodon', '1/4', FLIES),
  beast('Rat', '0'),
  beast('Raven', '0', FLIES),
  beast('Reef Shark', '1/2'),
  beast('Riding Horse', '1/4'),
  beast('Scorpion', '0'),
  beast('Seahorse', '0'),
  beast('Spider', '0'),
  beast('Tiger', '1'),
  beast('Venomous Snake', '1/8'),
  beast('Vulture', '0', FLIES),
  beast('Warhorse', '1/2'),
  beast('Weasel', '0'),
  beast('Wolf', '1/4'),
];
