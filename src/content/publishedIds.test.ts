// Saved characters and homebrew point at content by id, so a published id must never be lost.
import { describe, expect, test } from 'vitest';
import type { Choice, ContentItem, Library } from '../rules/types';
import { contentIds, putThemBack } from './contentIds';
import { builtIn } from './index';
import published from './published-ids.json';

test('every published id is still in the content', () => {
  const now = new Set(contentIds(builtIn));
  const missing = published.filter((id) => !now.has(id));
  expect(missing, putThemBack(missing)).toEqual([]);
});

test('every id in the content is published', () => {
  const locked = new Set(published);
  const added = contentIds(builtIn).filter((id) => !locked.has(id));
  expect(
    added,
    'New ids. Check they are right, because they can never change, then run: npm run lock-ids',
  ).toEqual([]);
});

describe('contentIds', () => {
  const pick = (id: string, options: Choice['options']): Choice => ({
    id, label: id, count: { 1: 1 }, kind: 'plain', options,
  });
  const item = (id: string, rest: Partial<ContentItem> = {}): ContentItem => ({
    id, name: id, edition: '5.5e', source: 'srd', features: [], choices: [], ...rest,
  });

  const mole = item('mole', {
    features: [
      {
        id: 'dig',
        name: 'Dig',
        level: 1,
        text: 'Digs.',
        tracker: { id: 'digs', name: 'Digs', max: 1, shortRest: 0, longRest: 'all' },
        choices: [
          pick('claw', [
            { id: 'long', name: 'Long', choices: [pick('tip', [{ id: 'sharp', name: 'Sharp' }])] },
            { id: 'short', name: 'Short' },
          ]),
        ],
      },
    ],
  });
  const lib: Library = {
    species: [{ ...mole, creatureType: 'Beast', size: 'Small', speed: 10 }],
    classes: ['digger', 'sifter'].map((id) => ({
      ...item(id), hitDie: 8, fixedHp: 5, saves: [], weapons: [], armor: [], shields: false, tools: [],
    })),
    subclasses: [{ ...item('tunneller'), classId: 'digger' }],
    backgrounds: [{ ...item('miner', { choices: [pick('pick', [])] }), skills: [], tools: [] }],
    armor: [{ id: 'fur', name: 'Fur', category: 'light', base: 11, maxDex: null, stealthDisadvantage: false }],
    spells: [{
      id: 'dirt-spray', name: 'Dirt Spray', level: 0, school: 'evocation', lists: ['digger'], time: 'Action',
      range: '10 feet', components: 'S', duration: 'Instantaneous', text: 'Sprays.', edition: '5.5e', source: 'srd',
    }],
    skills: [{ id: 'burrowing', name: 'Burrowing', ability: 'str' }],
    common: [pick('tongues', [{ id: 'squeak', name: 'Squeak' }])],
    grantedLanguages: ['Common'],
  };
  const changed = (change: (copy: Library) => void): string[] => {
    const copy = structuredClone(lib);
    change(copy);
    return contentIds(copy);
  };

  test('lists every id a saved character may hold, sorted', () => {
    expect(contentIds(lib)).toEqual(
      [
        'armor fur',
        'background miner',
        'class digger',
        'class sifter',
        'common choice tongues (plain)',
        'common choice tongues option squeak',
        'miner choice pick (plain)',
        'mole choice claw (plain)',
        'mole choice claw option long',
        'mole choice claw option short',
        'mole choice claw/long/tip (plain)',
        'mole choice claw/long/tip option sharp',
        'mole feature dig',
        'mole tracker digs',
        'skill burrowing',
        'species mole',
        'spell dirt-spray',
        'subclass tunneller of digger',
      ].sort(),
    );
  });

  test('changes when an option is removed', () => {
    const ids = changed((copy) => copy.species[0]!.features[0]!.choices![0]!.options.pop());
    expect(ids).not.toContain('mole choice claw option short');
  });

  test('changes when a choice becomes another kind', () => {
    const ids = changed((copy) => {
      copy.species[0]!.features[0]!.choices![0]!.kind = 'tool';
    });
    expect(ids).toContain('mole choice claw (tool)');
    expect(ids).not.toContain('mole choice claw (plain)');
    expect(ids).toContain('mole choice claw option short');
  });

  test('changes when a tracker is renamed', () => {
    const ids = changed((copy) => {
      copy.species[0]!.features[0]!.tracker!.id = 'burrows';
    });
    expect(ids).toContain('mole tracker burrows');
    expect(ids).not.toContain('mole tracker digs');
  });

  test('changes when a subclass moves to another class', () => {
    const ids = changed((copy) => {
      copy.subclasses[0]!.classId = 'sifter';
    });
    expect(ids).toContain('subclass tunneller of sifter');
    expect(ids).not.toContain('subclass tunneller of digger');
  });
});
