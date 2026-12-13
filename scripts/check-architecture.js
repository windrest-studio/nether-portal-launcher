import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readModuleCatalog } from './module-catalog.js';
import { parseExcludeList } from './publish-filter.js';
import { hasIcon } from '../src/frontend/icons.js';

const root = process.cwd();
const problems = [];

async function walk(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['node_modules', '.runtime', '.dist', '.git', 'engine'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path, files);
    else files.push(path);
  }
  return files;
}

const catalog = await readModuleCatalog(join(root, 'src', 'frontend', 'modules'));
for (const entry of catalog) {
  if (!hasIcon(entry.icon)) problems.push(`Module ${entry.id} uses an unknown icon: ${entry.icon}`);
}

const files = await walk(join(root, 'src'));
for (const file of files) {
  if (!file.endsWith('.js')) continue;
  const text = await readFile(file, 'utf8');
  if (/from\s+['"][^'"]*\/pages\//.test(text)) problems.push(`Legacy pages import in ${relative(root, file)}`);
  if (file.endsWith('titleBar.js') && /data-tab="(home|download|manage|community|settings)"/.test(text)) {
    problems.push('Navigation is hardcoded in titleBar.js');
  }
}

const exclude = parseExcludeList(await readFile(join(root, '.publish-exclude'), 'utf8'));
for (const required of ['src/frontend/modules/community', 'src/backend/community', 'engine']) {
  if (!exclude.includes(required)) problems.push(`.publish-exclude is missing ${required}`);
}

const generate = spawnSync(process.execPath, ['scripts/generate-modules.js', '--check'], { cwd: root, encoding: 'utf8' });
if (generate.status !== 0) problems.push('Generated module catalog is stale');

const engine = await import('../src/frontend/core/engine-loader.js');
const capabilities = engine.engineLoader.capabilities();
if (capabilities.mode !== 'local-java' || capabilities.wasmRuntime !== false) problems.push('Engine loader advertises an unsupported runtime');

if (problems.length) {
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(`Architecture check passed: ${catalog.length} modules (${catalog.map(entry => entry.id).join(', ')})`);
