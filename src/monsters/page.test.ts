import { describe, expect, it } from 'vitest';
import { clatterjaw, misterLid, soggyBottom } from '../test/monsters';
import { DANGERS, newMonster, type Attack, type Monster, type Part } from './model';
import { forEveryone, forTheDungeonMaster, type StatBlock } from './page';

const attack = (change: Partial<Attack>): Attack => ({ kind: 'melee', damageType: 'Piercing', share: 'usual', ...change });
const part = (name: string, change: Partial<Part> = {}): Part => ({ id: `p-${name}`, name, text: '', ...change });
const doing = (...actions: Part[]): Monster => ({ ...newMonster(), actions });

/** "Actions: Bite. Melee Attack Roll: ...", as they read from top to bottom. */
const lines = ({ sections }: StatBlock) =>
  sections.flatMap(({ title, parts }) =>
    parts.map((p) => [`${title}: ${p.name}.`, ...p.rule.map(({ label, text }) => `${label}: ${text}`), p.text].filter(Boolean).join(' ')));
const facts = (m: Monster) => Object.fromEntries(forTheDungeonMaster(m).facts.map(({ label, text }) => [label, text]));

describe('the side for everyone', () => {
  it('has what everyone sees, and nothing else', () => {
    expect(forEveryone(clatterjaw())).toEqual({
      name: 'Clatterjaw', size: 'Large monster', look: 'All teeth and no lunch.', pitch: 'One careful owner.',
    });
  });

  it('is the same whatever the secret and the numbers are', () => {
    const plain = clatterjaw();
    const { name, look, pitch, size, type } = plain;
    expect(forEveryone(plain)).toEqual(forEveryone({ ...newMonster(), name, look, pitch, size, type, danger: '30' }));
  });

  it('has a name for one without', () => {
    expect(forEveryone(soggyBottom({ name: ' ' }))).toEqual({ name: 'Unnamed monster', size: 'Small monster', look: '', pitch: '' });
  });
});

describe('the side for the Dungeon Master', () => {
  it('says all of a monster in the words of the rules', () => {
    const block = forTheDungeonMaster(clatterjaw());
    expect(block).toMatchObject({
      name: 'Clatterjaw',
      kind: 'Large Undead',
      look: 'All teeth and no lunch.',
      secret: [
        { label: 'What it really is', text: 'It is held together by string.' },
        { label: 'How somebody could find out', text: 'It rattles.' },
        { label: 'What it wants', text: 'Its left foot.' },
      ],
      armorClass: '14',
      initiative: '+2 (12)',
      hitPoints: '90 (12d10 + 24)',
      speed: '20 ft., Swim 40 ft.',
    });
    expect(block.scores[0]).toEqual({ name: 'Str', score: 18, modifier: '+4', save: '+4' });
    expect(block.scores.map(({ name }) => name)).toEqual(['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']);
    expect(block.facts).toEqual([
      { label: 'Skills', text: 'Perception +3, Stealth +5' },
      { label: 'Vulnerabilities', text: 'Bludgeoning' },
      { label: 'Resistances', text: 'Piercing' },
      { label: 'Immunities', text: 'Poison; Poisoned' },
      { label: 'Senses', text: 'Darkvision 60 ft.; Passive Perception 13' },
      { label: 'Languages', text: 'None' },
      { label: 'CR', text: '5 (XP 1,800; PB +3)' },
    ]);
    expect(lines(block)).toEqual([
      'Traits: Loose Bones. It fits through any gap.',
      'Actions: Multiattack. The monster makes two Bite attacks.',
      'Actions: Bite. Melee Attack Roll: +9, reach 5 ft. Hit: 15 (2d10 + 4) Piercing damage.',
      'Actions: Rattle (Recharge 5–6). Constitution Saving Throw: DC 14, each creature in a 15-foot Cone. ' +
        'Failure: 28 (8d6) Thunder damage. Success: Half damage. Very loud.',
      'Bonus Actions: Dive (3/Day). It hides.',
      'Reactions: Snap (1/Day). It snaps back.',
    ]);
  });

  it('reads well with next to nothing filled in', () => {
    const block = forTheDungeonMaster(soggyBottom());
    expect(block).toMatchObject({ secret: [], sections: [], speed: '30 ft.', armorClass: '12' });
    expect(block.facts).toEqual([
      { label: 'Senses', text: 'Passive Perception 8' },
      { label: 'Languages', text: 'None' },
      { label: 'CR', text: '0 (XP 0; PB +2)' },
    ]);
    expect(JSON.stringify(block)).not.toMatch(/undefined|NaN|null|\(\)/);
  });

  it('has only the parts of the secret that are filled in', () => {
    const secret = { truth: ' ', tell: 'It breathes.', wants: '' };
    expect(forTheDungeonMaster(misterLid({ secret })).secret).toEqual([{ label: 'How somebody could find out', text: 'It breathes.' }]);
  });

  it('gives every speed, sense, and thing that cannot hurt it', () => {
    const m: Monster = {
      ...newMonster(),
      speeds: { walk: 0, fly: 60, swim: 5, climb: 10, burrow: 15 },
      shrugsOff: { resists: ['Fire', 'Cold', 'Cold'], immune: [], hates: [], conditions: ['Prone', ' ', 'Charmed'] },
      languages: 'Rude gestures',
    };
    expect(forTheDungeonMaster(m).speed).toBe('0 ft., Burrow 15 ft., Climb 10 ft., Fly 60 ft., Swim 5 ft.');
    expect(facts(m)).toMatchObject({ Resistances: 'Cold, Fire', Immunities: 'Charmed, Prone', Languages: 'Rude gestures' });
  });

  it.each<[string, Attack, string[]]>([
    ['ranged', attack({ kind: 'ranged' }), ['Ranged Attack Roll: +4, range 60 ft.', 'Hit: 6 (1d8 + 2) Piercing damage.']],
    ['ranged, with its own range', attack({ kind: 'ranged', reach: 120, own: { toHit: -1, dice: '3' } }), [
      'Ranged Attack Roll: −1, range 120 ft.', 'Hit: 3 Piercing damage.',
    ]],
    ['a line', attack({ kind: 'area', area: { shape: 'line', feet: 80 }, save: 'str', own: { dc: 9, dice: '2d6' } }), [
      'Strength Saving Throw: DC 9, each creature in an 80-foot-long, 5-foot-wide Line.', 'Failure: 7 (2d6) Piercing damage.', 'Success: Half damage.',
    ]],
    ['all around', attack({ kind: 'area', area: { shape: 'around', feet: 10 }, own: { dice: '2d6' } }), [
      'Dexterity Saving Throw: DC 10, each creature in a 10-foot Emanation originating from the monster.',
      'Failure: 7 (2d6) Piercing damage.', 'Success: Half damage.',
    ]],
    ['an area not yet chosen', attack({ kind: 'area', own: { dice: '2d6' } }), [
      'Dexterity Saving Throw: DC 10, each creature in a 15-foot Cone.', 'Failure: 7 (2d6) Piercing damage.', 'Success: Half damage.',
    ]],
  ])('an attack that is %s', (_, how, expected) => {
    const [{ parts }] = forTheDungeonMaster(doing(part('Spit', { attack: how }))).sections as [StatBlock['sections'][0]];
    expect(parts.at(-1)!.rule.map(({ label, text }) => `${label}: ${text}`)).toEqual(expected);
  });

  describe('Multiattack', () => {
    const bite = part('Bite', { attack: attack({}) });
    const spit = part('Spit', { attack: attack({ kind: 'ranged' }) });
    const claw = part('Claw', { attack: attack({}) });
    const multiattack = (attacks: number, ...actions: Part[]) =>
      lines(forTheDungeonMaster({ ...doing(...actions), own: { attacks } })).filter((l) => l.includes('Multiattack'));

    it.each<[string, number, Part[], string[]]>([
      ['one kind', 3, [bite], ['Actions: Multiattack. The monster makes three Bite attacks.']],
      ['two kinds', 2, [bite, spit], ['Actions: Multiattack. The monster makes two attacks, using Bite or Spit in any combination.']],
      ['three kinds', 20, [bite, spit, claw], ['Actions: Multiattack. The monster makes twenty attacks, using Bite, Spit, or Claw in any combination.']],
      ['one that has no name', 2, [bite, part('', { attack: attack({}) })], ['Actions: Multiattack. The monster makes two attacks.']],
      ['one attack a turn', 1, [bite], []],
      ['none a turn', 0, [bite], []],
      ['nothing to attack with', 2, [part('Hide')], []],
      ['only an area', 2, [part('Roar', { attack: attack({ kind: 'area' }) })], []],
      ['only what needs a moment', 2, [part('Gulp', { often: 'recharge', attack: attack({}) })], []],
      ['one of his own', 2, [bite, part('multiattack ', { text: 'As many as it likes.' })], []],
    ])('with %s', (_, attacks, actions, expected) => {
      expect(multiattack(attacks, ...actions).filter((l) => !l.includes('likes'))).toEqual(expected);
    });
  });

  it('has something to call what has no name', () => {
    const nameless = [part(' ', { text: 'It does.' })];
    const m = { ...newMonster(), traits: nameless, actions: nameless, bonusActions: nameless, reactions: nameless };
    expect(lines(forTheDungeonMaster(m))).toEqual([
      'Traits: Unnamed trait. It does.', 'Actions: Unnamed action. It does.',
      'Bonus Actions: Unnamed Bonus Action. It does.', 'Reactions: Unnamed Reaction. It does.',
    ]);
  });

  it('has every number at every danger', () => {
    for (const danger of DANGERS) {
      const text = JSON.stringify(forTheDungeonMaster(clatterjaw({ danger, own: {} })));
      expect(text).not.toMatch(/undefined|NaN|null/);
      expect(text).toContain(`"${danger} (XP `);
    }
  });
});
