import { createWriteStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const result = spawnSync('zip', ['-r', '.dist/nether-portal-launcher.zip', '.', '-x', '.runtime/*', '.cache/*', '.dist/*', 'node_modules/*', '.git/*'], { stdio: 'inherit' });
if (result.status !== 0) throw new Error('zip command failed');
console.log('Package written to .dist/nether-portal-launcher.zip');
