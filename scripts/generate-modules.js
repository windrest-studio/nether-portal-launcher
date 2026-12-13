import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readModuleCatalog, renderModuleLoaders, renderModuleIds } from './module-catalog.js';

const root = process.cwd();
const checkOnly = process.argv.includes('--check');
const modulesDir = join(root, 'src', 'frontend', 'modules');
const loadersPath = join(root, 'src', 'frontend', 'core', 'manifests.js');
const idsPath = join(root, 'src', 'shared', 'modules.js');

const entries = await readModuleCatalog(modulesDir);
const expected = [
  [loadersPath, renderModuleLoaders(entries)],
  [idsPath, renderModuleIds(entries)]
];

let changed = 0;
for (const [path, content] of expected) {
  const current = await readFile(path, 'utf8').catch(() => '');
  if (current === content) continue;
  changed += 1;
  if (checkOnly) {
    console.error(`Module catalog is stale: ${path}`);
  } else {
    await writeFile(path, content, 'utf8');
  }
}

if (checkOnly) {
  if (changed) {
    console.error('Run npm run modules to regenerate the catalog.');
    process.exit(1);
  }
  console.log(`Module catalog is current: ${entries.map(entry => entry.id).join(', ')}`);
} else {
  console.log(`Module catalog updated (${entries.length} modules, ${changed} files changed).`);
}
