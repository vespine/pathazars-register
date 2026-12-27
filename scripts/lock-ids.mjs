// Adds the content's new ids to src/content/published-ids.json. It never takes one away: if a published
// id is missing from the content, nothing is changed.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
/** Vite reads the TypeScript. The app's own config is not needed for that. */
const load = async (path) => (await runnerImport(at(path), { configFile: false, logLevel: 'error' })).module;

const file = at('src/content/published-ids.json');
const { builtIn } = await load('src/content/index.ts');
const { contentIds, putThemBack } = await load('src/content/contentIds.ts');

const published = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
const now = contentIds(builtIn);
const missing = published.filter((id) => !now.includes(id));

if (missing.length) {
  console.error(putThemBack(missing));
  process.exitCode = 1;
} else {
  const added = now.filter((id) => !published.includes(id));
  if (added.length) writeFileSync(file, `${JSON.stringify([...published, ...added].sort(), null, 2)}\n`);
  console.log(added.length ? `Added ${added.length}:\n${added.join('\n')}` : 'No new ids.');
}
