import { describe, expect, test } from 'vitest';
import { newCharacter, type Character } from '../../../character/model';
import { copyOf, parseHomebrew } from '../../../homebrew/model';
import { derive, rest } from '../../../rules/derive';
import { buildLibrary, builtIn } from '../../index';
import { choice, feature } from '../../testHelpers';
import { goliath } from './goliath';

const character = (level: number, speciesId = 'goliath'): Character => ({
  ...newCharacter(), level, speciesId, choices: { [`${speciesId}:giant-ancestry`]: ['fire'] },
});

describe('Goliath', () => {
  test('traits', () => {
    expect(goliath).toMatchObject({ id: 'goliath', name: 'Goliath', creatureType: 'Humanoid', size: 'Medium', speed: 35 });
    expect(goliath.features.map((f) => [f.level, f.name])).toEqual([
      [1, 'Giant Ancestry'], [5, 'Large Form'], [1, 'Powerful Build'],
    ]);
  });

  test('one of six ancestries', () => {
    const ancestry = choice(goliath, 'giant-ancestry');
    expect(ancestry).toMatchObject({ kind: 'plain', count: { 1: 1 } });
    expect(ancestry.options.map((o) => [o.id, o.name])).toEqual([
      ['cloud', 'Cloud’s Jaunt (Cloud Giant)'], ['fire', 'Fire’s Burn (Fire Giant)'],
      ['frost', 'Frost’s Chill (Frost Giant)'], ['hill', 'Hill’s Tumble (Hill Giant)'],
      ['stone', 'Stone’s Endurance (Stone Giant)'], ['storm', 'Storm’s Thunder (Storm Giant)'],
    ]);
    const says = (id: string) => ancestry.options.find((o) => o.id === id)!.text;
    expect(says('cloud')).toContain('up to 30 feet');
    expect(says('fire')).toContain('1d10 Fire damage');
    expect(says('frost')).toContain('1d6 Cold damage');
    expect(says('stone')).toContain('roll 1d12');
    expect(says('storm')).toContain('1d8 Thunder damage');
  });

  test('has as many uses of it as his Proficiency Bonus, and Large Form from level 5', () => {
    expect(feature(goliath, 'giant-ancestry').tracker).toEqual({
      id: 'giant-ancestry', name: 'Giant Ancestry', max: 'proficiencyBonus', shortRest: 0, longRest: 'all',
    });
    const trackers = (level: number) =>
      derive(character(level), builtIn).features.flatMap((f) => (f.tracker ? [[f.feature.id, f.tracker.max]] : []));
    expect(trackers(1)).toEqual([['giant-ancestry', 2]]);
    expect(trackers(4)).toEqual([['giant-ancestry', 2]]);
    expect(trackers(5)).toEqual([['giant-ancestry', 3], ['large-form', 1]]);

    const tired = { ...character(5), trackersUsed: { 'goliath:giant-ancestry': 3, 'goliath:large-form': 1 } };
    expect(rest(tired, 'short', builtIn).trackersUsed).toEqual(tired.trackersUsed);
    expect(rest(tired, 'long', builtIn).trackersUsed).toEqual({ 'goliath:giant-ancestry': 0, 'goliath:large-form': 0 });
  });

  test('shows only the ancestry he chose', () => {
    const { features, speed } = derive(character(1), builtIn);
    expect(speed).toBe(35);
    expect(features[0]!.picks.map((o) => o.id)).toEqual(['fire']);
  });

  test('a copy behaves like the original', () => {
    const h = copyOf('species', goliath);
    expect(parseHomebrew(h).ok).toBe(true);
    const copied = derive(character(5, h.id), buildLibrary([h]));
    const sameNames = JSON.stringify(copied).replaceAll(h.id, 'goliath').replaceAll(' (copy)', '');
    expect(JSON.parse(sameNames)).toEqual(derive(character(5), builtIn));
  });
});
