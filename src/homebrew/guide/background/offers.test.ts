import { describe, expect, test } from 'vitest';
import { builtIn } from '../../../content';
import { originFeats } from '../../../content/srd52/shared/feats';
import { allTools } from '../../../content/srd52/shared/tools';
import type { Background } from '../../../rules/types';
import { copyOf } from '../../model';
import { ABILITY_OFFERS } from './abilities';
import { isKnackAsMade, KNACK_OFFERS, knackIn, knackOf } from './knacks';
import { offersFor } from './offers';
import { GOODS } from './shop';
import { SKILL_OFFERS } from './skills';
import { STORY_TAGS } from './story';
import { TOOL_OFFERS, toolCalled } from './tools';

const pairs = (list: { id: string; name: string }[]) => list.map(({ id, name }) => [id, name]);

describe('the offers', () => {
  test('are everything that is included, by its own name', () => {
    expect(pairs(SKILL_OFFERS)).toEqual(pairs(builtIn.skills));
    expect(ABILITY_OFFERS.map((o) => o.name)).toEqual(['Strength', 'Dexterity', 'Constitution', 'Intelligence', 'Wisdom', 'Charisma']);
    expect(pairs(TOOL_OFFERS)).toEqual(pairs(allTools));
    expect(pairs(KNACK_OFFERS)).toEqual(pairs(originFeats));
  });

  test('each have a line of their own and something that they fit', () => {
    const all = [...SKILL_OFFERS, ...ABILITY_OFFERS, ...TOOL_OFFERS, ...KNACK_OFFERS, ...GOODS];
    expect(new Set(all.map((o) => o.about)).size).toBe(all.length);
    for (const { name, about, tags } of all) {
      expect(about, name).toMatch(/^[A-Z].*[.!?]$/);
      expect(tags.length, name).toBeGreaterThan(0);
      expect(new Set(tags).size, name).toBe(tags.length);
    }
  });

  test('are enough for every tag', () => {
    for (const { id } of STORY_TAGS) {
      const fit = (offers: { tags: string[] }[]) => offers.filter((o) => o.tags.includes(id)).length;
      expect(fit([...SKILL_OFFERS, ...TOOL_OFFERS]), id).toBeGreaterThanOrEqual(3);
      expect(fit(SKILL_OFFERS), id).toBeGreaterThanOrEqual(1);
      expect(fit(ABILITY_OFFERS), id).toBeGreaterThanOrEqual(1);
      expect(fit(KNACK_OFFERS), id).toBeGreaterThanOrEqual(1);
      expect(fit(GOODS), id).toBeGreaterThanOrEqual(3);
    }
  });
});

test('offersFor puts those that share the most tags first, otherwise in the order given', () => {
  const offers = [{ n: 1, tags: ['books' as const] }, { n: 2, tags: ['magic' as const] }, { n: 3, tags: ['care' as const] }, { n: 4, tags: ['books' as const, 'magic' as const] }];
  const { fitting, others } = offersFor(offers, ['magic', 'books']);
  expect([fitting.map((o) => o.n), others.map((o) => o.n)]).toEqual([[4, 1, 2], [3]]);
  expect(offersFor(offers, [])).toEqual({ fitting: [], others: offers });
});

describe('knackOf', () => {
  test('is the feat as a copied background has it', () => {
    for (const b of builtIn.backgrounds) {
      const copied = (copyOf('background', b).item as Background).features[0]!;
      expect(knackOf(b.features[0]!.id)).toEqual(copied);
    }
  });

  test('gives a fresh one each time, known for what it is until he changes it', () => {
    expect(KNACK_OFFERS).toHaveLength(6);
    for (const { id, name } of KNACK_OFFERS) {
      const f = knackOf(id);
      expect(f).toMatchObject({ name, level: 1 });
      expect(knackOf(id)).not.toBe(f);
      expect(knackIn(f)?.id).toBe(id);
      expect(isKnackAsMade(f)).toBe(true);
      expect(isKnackAsMade({ ...f, text: 'Mine.' })).toBe(false);
      expect(knackIn({ ...f, name: 'Lamp Trick' })).toBeUndefined();
      expect(isKnackAsMade({ ...f, name: 'Lamp Trick' })).toBe(false);
    }
  });
});

test('a tool is known however he types its apostrophe and capitals', () => {
  expect(toolCalled(' cook\'s utensils ')?.id).toBe('cooks-utensils');
  expect(toolCalled('Musical Instrument (Lute)')?.id).toBe('lute');
  expect(toolCalled('Lute polish')).toBeUndefined();
  expect(toolCalled('')).toBeUndefined();
});
