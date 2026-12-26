import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const htmlPath = resolve(root, 'cloudflare/public/index.html');
const cssPath = resolve(root, 'src/frontend/styles.css');
const appPath = resolve(root, 'src/frontend/app.js');

let html = readFileSync(htmlPath, 'utf8');
const css = readFileSync(cssPath, 'utf8').trimEnd();

const assetsMatch = html.match(/window\.__NPL_ASSETS__ = (\{.*?\});\n/);
if (!assetsMatch) throw new Error('Preview asset map is missing');
const assets = JSON.parse(assetsMatch[1]);

const workdir = mkdtempSync(join(tmpdir(), 'npl-preview-'));
const bundlePath = join(workdir, 'bundle.js');
try {
  execFileSync('npx', ['--yes', 'esbuild@0.25.12', appPath, '--bundle', '--format=esm', '--target=es2022', `--outfile=${bundlePath}`, '--log-level=error'], {
    cwd: root,
    stdio: 'inherit'
  });
} catch (error) {
  rmSync(workdir, { recursive: true, force: true });
  throw error;
}
let bundle = readFileSync(bundlePath, 'utf8');
rmSync(workdir, { recursive: true, force: true });

function assetUrl(path) {
  const value = assets[path];
  if (!value) throw new Error(`Preview asset URL missing for ${path}`);
  return value;
}

bundle = bundle.replace(/(assetIcons = Object\.freeze\(\{)([\s\S]*?)(\n\}\);)/, (match, head, body, tail) => {
  const replaced = body.replace(/^(\s+)([A-Za-z0-9_]+): "([^"]+)",?$/gm, (line, indent, key, relative) => {
    const url = assets[`/assets/icons/${relative}`];
    if (!url) return line;
    const comma = line.trimEnd().endsWith(',') ? ',' : '';
    return `${indent}${key}: "${url}"${comma}`;
  });
  return `${head}${replaced}${tail}`;
});

bundle = bundle.replace(/(loaderLogos = Object\.freeze\(\{)([\s\S]*?)(\n\}\);)/, (match, head, body, tail) => {
  const replaced = body.replace(/^(\s+)([A-Za-z0-9_]+): "([^"]+)",?$/gm, (line, indent, key, relative) => {
    const url = assets[`/assets/icons/loaders/${relative}`];
    if (!url) return line;
    const comma = line.trimEnd().endsWith(',') ? ',' : '';
    return `${indent}${key}: "${url}"${comma}`;
  });
  return `${head}${replaced}${tail}`;
});

bundle = bundle
  .replaceAll('src="/assets/icons/${assetIcons[name]}"', 'src="${assetIcons[name]}"')
  .replaceAll('`/assets/icons/${assetIcons[name]}`', '`${assetIcons[name]}`')
  .replaceAll('`/assets/icons/${loaderLogos[loader]}`', '`${loaderLogos[loader]}`')
  .replaceAll('"/assets/icons/blocks/grass.png"', JSON.stringify(assetUrl('/assets/icons/blocks/grass.png')))
  .replaceAll('"/assets/skins/steve.png"', JSON.stringify(assetUrl('/assets/skins/steve.png')));

bundle = bundle.replace(/function wallpaperCandidates\(\) \{[\s\S]*?\n\}/, () => `function wallpaperCandidates() {
  const custom = appearanceSettings().backgroundImage || "";
  const list = [];
  if (custom) list.push(custom);
  list.push(${JSON.stringify(assetUrl('/assets/wallpapers/default.jpg'))});
  return [...new Set(list)];
}`);

if (/\/assets\//.test(bundle)) {
  const index = bundle.indexOf('/assets/');
  throw new Error(`Unresolved asset path in bundle near: ${bundle.slice(Math.max(0, index - 80), index + 120)}`);
}

const styleStart = html.indexOf('<style>\n');
const styleEnd = html.indexOf('\n</style>', styleStart);
if (styleStart < 0 || styleEnd < 0) throw new Error('Preview style block is missing');
html = `${html.slice(0, styleStart + '<style>\n'.length)}${css}${html.slice(styleEnd)}`;

const moduleStart = html.indexOf('<script type="module">');
const moduleEnd = html.indexOf('</script>', moduleStart);
if (moduleStart < 0 || moduleEnd < 0) throw new Error('Preview module script block is missing');
html = `${html.slice(0, moduleStart + '<script type="module">'.length)}${bundle.trimEnd()}${html.slice(moduleEnd)}`;

writeFileSync(htmlPath, html);
console.log(`Synced preview HTML: ${Buffer.byteLength(html)} bytes, ${bundle.split('\n').length} bundle lines`);
