import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = await readFile(resolve(root, 'public/index.html'), 'utf8');
if (!html.includes('<!doctype html>')) throw new Error('public/index.html is not a valid HTML document');
const output = `export const PAGE_HTML = ${JSON.stringify(html, null, 0)};\n`;
const target = resolve(root, 'src/page.js');
await mkdir(dirname(target), { recursive: true });
await writeFile(target, output);
console.log(`Built src/page.js (${Buffer.byteLength(output)} bytes)`);
