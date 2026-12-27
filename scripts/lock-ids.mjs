// Adds the content's new ids to src/content/published-ids.json, or to a file given as an argument. It
// never takes one away: if a published id is missing from the content, nothing is changed.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
/** Vite reads the TypeScript. The app's own config is not needed for that. */
const load = async (path) => (await runnerImport(at(path), { configFile: false, logLevel: 'error' })).module;

const LIST = 'src/content/published-ids.json';
const file = process.argv[2] ? resolve(process.argv[2]) : at(LIST);

/** The published ids, or null if the list is lost. Starting a new one would forget what was published. */
function readPublished() {
  try {
    const ids = JSON.parse(readFileSync(file, 'utf8'));
    return Array.isArray(ids) && ids.length > 0 && ids.every((id) => typeof id === 'string') ? ids : null;
  } catch {
    return null;
  }
}

async function lockIds(published) {
  const { builtIn } = await load('src/content/index.ts');
  const { contentIds, putThemBack } = await load('src/content/contentIds.ts');

  const now = contentIds(builtIn);
  const missing = published.filter((id) => !now.includes(id));
  if (missing.length) {
    console.error(putThemBack(missing));
    process.exitCode = 1;
    return;
  }
  const added = now.filter((id) => !published.includes(id));
  const all = [...new Set([...published, ...added])].sort();
  if (added.length || all.length < published.length) writeFileSync(file, `${JSON.stringify(all, null, 2)}\n`);
  console.log(added.length ? `Added ${added.length}:\n${added.join('\n')}` : 'No new ids.');
}

const published = readPublished();
if (published) {
  await lockIds(published);
} else {
  console.error(
    `The list of published ids is missing or damaged: ${file}\n` +
      `Nothing was changed. Restore it from git: git checkout HEAD -- ${LIST}`,
  );
  process.exitCode = 1;
}
