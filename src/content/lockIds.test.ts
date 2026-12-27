// Runs scripts/lock-ids.mjs on a copy of the list, never on the real one.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { contentIds } from './contentIds';
import { builtIn } from './index';

// Not published-ids.json, so that a new or missing id fails only the tests that say what to do about it.
const published = contentIds(builtIn);

let folder: string;
let file: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'lock-ids-'));
  file = join(folder, 'ids.json');
});
afterEach(() => rmSync(folder, { recursive: true }));

const lockIds = () => spawnSync('node', ['scripts/lock-ids.mjs', file], { encoding: 'utf8' });
const asFile = (ids: string[]) => `${JSON.stringify(ids, null, 2)}\n`;

test.each([
  ['missing', null],
  ['empty', ''],
  ['damaged', '["class barbarian",'],
  ['not a list', '{}'],
  ['a list of nothing', '[]'],
])('a list that is %s stops it, and is left as it was', (_, before) => {
  if (before !== null) writeFileSync(file, before);
  const { status, stderr } = lockIds();
  expect(status).toBe(1);
  expect(stderr).toContain('Restore it from git');
  expect(existsSync(file) ? readFileSync(file, 'utf8') : null).toBe(before);
}, 20_000);

test('adds what is new, and lists nothing twice', () => {
  const [first, second, ...rest] = published;
  writeFileSync(file, asFile([second!, second!, ...rest]));
  const { status, stdout } = lockIds();
  expect(status).toBe(0);
  expect(stdout).toContain(`Added 1:\n${first}`);
  expect(readFileSync(file, 'utf8')).toBe(asFile(published));
}, 20_000);

test('a published id that is gone from the content stops it, and nothing is changed', () => {
  const before = asFile([...published.slice(1), 'class turnip']);
  writeFileSync(file, before);
  const { status, stderr } = lockIds();
  expect(status).toBe(1);
  expect(stderr).toContain('Put them back: class turnip');
  expect(readFileSync(file, 'utf8')).toBe(before);
}, 20_000);
