import { describe, expect, test } from 'vitest';
import { builtIn } from '../../../content';
import { goodForTool, goodCalled, GOODS, moneyLeft, packOf, packText, PURSE, type Pack } from './shop';
import { TOOL_OFFERS } from './tools';

const TOOL_GOODS = TOOL_OFFERS.flatMap((t) => goodForTool(t.id) ?? []);

describe('the goods', () => {
  test('are about 35, for whole gold pieces, and none dearer than 25', () => {
    expect(GOODS.length).toBeGreaterThanOrEqual(32);
    expect(GOODS.length).toBeLessThanOrEqual(38);
    for (const { name, price } of GOODS) {
      expect(Number.isInteger(price) && price >= 1 && price <= 25, name).toBe(true);
    }
  });

  test('each have an id and a name of their own, tools included, that can stand in a list', () => {
    const all = [...GOODS, ...TOOL_GOODS];
    expect(new Set(all.map((g) => g.id)).size).toBe(all.length);
    expect(new Set(all.map((g) => g.name)).size).toBe(all.length);
    for (const { name } of all) expect(name).not.toMatch(/,|GP|'/);
  });

  test('have every tool that costs what is in the purse or less', () => {
    expect(TOOL_GOODS).toHaveLength(TOOL_OFFERS.length);
    for (const { name, price } of TOOL_GOODS) expect(Number.isInteger(price) && price >= 1 && price <= PURSE, name).toBe(true);
  });

  test('cost what they do in the included backgrounds', () => {
    // Calligrapher's Supplies, Book, Holy Symbol, Parchment, Robe and 8 GP come to 50.
    const prices = ['Calligrapher’s Supplies', 'Book', 'Holy Symbol', 'Parchment (10 sheets)', 'Robe'].map((n) => goodCalled(n)!.price);
    expect(prices.reduce((a, b) => a + b)).toBe(PURSE - 8);
    const criminal = goodCalled('Dagger')!.price * 2 + ['Thieves’ Tools', 'Crowbar', '2 Pouches', 'Traveler’s Clothes'].reduce((sum, n) => sum + goodCalled(n)!.price, 0);
    expect(criminal).toBe(PURSE - 16);
  });
});

const TYPED = [
  '', 'a dragon’s milk tooth', 'a lamp, a wick, and a match', '🎃🐉', '<b>Boo</b>', 'n'.repeat(200),
  '5 GP', 'a purse with 5 GP', 'a tooth, 5 GP', '45 GP', '0 GP', ',', ', ', 'GP',
  ...GOODS.map((g) => g.name), 'Rope, Dagger', 'Healer’s Kit, 5 GP',
];
/** As he might buy: nothing, one of each, and as much as he can pay for from every place on the list. */
const BASKETS = [[], ...GOODS.map((g) => [g.id]), ...GOODS.map((_, from) => {
  const bought: string[] = [];
  let left = PURSE;
  for (const g of [...GOODS.slice(from), ...GOODS.slice(0, from)]) if (g.price <= left) (bought.push(g.id), (left -= g.price));
  return bought;
})];

describe('the pack', () => {
  test('is written as the included backgrounds are', () => {
    expect(packText({ bought: ['dagger', 'rope', 'travelers-clothes'], keepsake: 'a dragon’s milk tooth' })).toBe(
      'Dagger, Rope, Traveler’s Clothes, a dragon’s milk tooth, 45 GP',
    );
    expect(packText({ bought: [], keepsake: '' })).toBe('50 GP');
    expect(packText({ bought: ['shortbow', 'book'], keepsake: '' })).toBe('Shortbow, Book');
    expect(moneyLeft({ bought: ['shortbow', 'dagger'], keepsake: 'x' })).toBe(23);
  });

  test('is read back as it was', () => {
    for (const bought of BASKETS) {
      for (const keepsake of ['', 'a dragon’s milk tooth', 'a lamp, a wick, and a match', '🎃🐉']) {
        expect(packOf(packText({ bought, keepsake }))).toEqual({ bought, keepsake });
      }
    }
    for (const g of TOOL_GOODS) expect(packOf(packText({ bought: [g.id], keepsake: '' }))).toEqual({ bought: [g.id], keepsake: '' });
  });

  test('is never read back as something else, whatever the keepsake is', () => {
    for (const bought of BASKETS) {
      for (const keepsake of TYPED) {
        const pack: Pack = { bought, keepsake };
        const read = packOf(packText(pack));
        if (read !== null) expect(read, packText(pack)).toEqual(pack);
      }
    }
    expect(packOf(packText({ bought: [], keepsake: 'Rope' }))).toEqual({ bought: [], keepsake: 'Rope' });
    // It could be either of two packs, so it is neither.
    const spent = ['shortbow', 'fine-clothes', 'costume', 'healers-kit'];
    expect(packText({ bought: spent, keepsake: '5 GP' })).toBe(packText({ bought: spent.slice(0, 3), keepsake: 'Healer’s Kit' }));
    expect(packOf(packText({ bought: spent, keepsake: '5 GP' }))).toBeNull();
  });

  test.each([
    '', ' ', 'A gate', 'Rope', 'Rope, 50 GP extra', 'Rope, 48 GP and a bit', 'Rope,49 GP', 'Rope, 049 GP', 'Rope, Rope, 48 GP', 'Dagger, 99 GP', 'Dagger, , 48 GP',
    'Rope, 49 gp', 'Rope, 49 GP ', 'Dagger, 48 GP, 0 GP', `${'n'.repeat(201)}, 50 GP`, 'a tooth\nand a lamp, 50 GP',
  ])('%j is his own words', (text) => expect(packOf(text)).toBeNull());

  test('whatever it can read, it would write the same', () => {
    for (const text of ['Dagger, sword, 48 GP', 'my things, 50 GP', 'Shortbow, Book, 0 GP', '50 GP', 'Rope, 49 GP']) expect(packText(packOf(text)!)).toBe(text);
  });

  test('the equipment of the included backgrounds is unchanged, or his own words', () => {
    for (const b of builtIn.backgrounds) {
      for (const { text } of b.choices.find((c) => c.kind === 'equipment')!.options) {
        const pack = packOf(text!);
        if (pack) expect(packText(pack)).toBe(text);
      }
    }
  });
});
