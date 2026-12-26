import { readdir, readFile } from 'node:fs/promises';
import { join, extname, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const forbidden = [new RegExp('T' + 'ODO\\b', 'i'), new RegExp('m' + 'ock\\b', 'i'), new RegExp('place' + 'holder\\b', 'i'), new RegExp('sam' + 'ple\\b', 'i'), new RegExp('de' + 'mo\\b', 'i')];
const skip = new Set(['node_modules', '.runtime', '.cache', '.dist', '.git', '.wrangler', 'dist', 'engine', 'target']);
const files = [];

async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else files.push(path);
  }
}

await walk(root);
for (const file of files) {
  const ext = extname(file);
  const rel = relative(root, file).split(sep).join('/');
  const external = file.split('/').includes('vendor');
  const bundledPreview = rel === 'cloudflare/public/index.html' || rel === 'cloudflare/src/page.js';
  if (!external && !bundledPreview && ['.js', '.json', '.html', '.css', '.md'].includes(ext)) {
    const text = await readFile(file, 'utf8');
    for (const rule of forbidden) {
      if (rule.test(text)) throw new Error(`Forbidden production wording in ${file}: ${rule}`);
    }
  }
  if (ext === '.js') {
    const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (result.status !== 0) throw new Error(result.stderr || result.stdout);
  }
}
console.log(`Validated ${files.length} files with strict syntax and wording checks.`);
