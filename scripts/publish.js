import { copyFile, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseExcludeList, isExcluded } from './publish-filter.js';

const root = process.cwd();
const outDir = join(root, '.dist', 'public');
const patterns = parseExcludeList(await readFile(join(root, '.publish-exclude'), 'utf8'));
const skipNames = new Set(['node_modules', '.runtime', '.dist', '.git', '.turbo', '.cache']);

async function copyTree(from, relative = '') {
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const next = relative ? `${relative}/${entry.name}` : entry.name;
    if (skipNames.has(entry.name)) continue;
    if (isExcluded(next, patterns)) continue;
    const source = join(from, entry.name);
    const target = join(outDir, next);
    if (entry.isDirectory()) {
      await mkdir(target, { recursive: true });
      await copyTree(source, next);
    } else {
      await mkdir(dirname(target), { recursive: true });
      await copyFile(source, target);
    }
  }
}

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await copyTree(root);

const generate = spawnSync(process.execPath, ['scripts/generate-modules.js'], { cwd: outDir, encoding: 'utf8' });
if (generate.status !== 0) throw new Error(generate.stderr || generate.stdout || 'Module catalog generation failed');

const modulesSource = await readFile(join(outDir, 'src', 'frontend', 'core', 'manifests.js'), 'utf8');
for (const pattern of patterns) {
  const modulePath = pattern.match(/modules\/([\w-]+)$/);
  if (!modulePath) continue;
  if (modulesSource.includes(`../modules/${modulePath[1]}/manifest.js`)) {
    throw new Error(`Excluded module still referenced after publish: ${modulePath[1]}`);
  }
}

const validate = spawnSync(process.execPath, ['scripts/validate.js'], { cwd: outDir, encoding: 'utf8' });
if (validate.status !== 0) throw new Error(validate.stderr || validate.stdout || 'Validation failed after exclusion');

console.log(`Public tree assembled at ${outDir}`);
console.log(`Modules kept: ${[...modulesSource.matchAll(/modules\/([\w-]+)\/manifest\.js/g)].map(match => match[1]).join(', ')}`);
console.log('Excluded paths:', patterns.join(', '));
console.log(validate.stdout.trim());
