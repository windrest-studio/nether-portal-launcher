import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function readModuleCatalog(modulesDir) {
  const entries = [];
  for (const entry of await readdir(modulesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = join(modulesDir, entry.name, 'manifest.js');
    const pagePath = join(modulesDir, entry.name, 'page.js');
    if (!(await exists(manifestPath))) continue;
    if (!(await exists(pagePath))) throw new Error(`Module ${entry.name} is missing page.js`);
    const namespace = await import(`${pathToFileURL(manifestPath).href}?t=${Date.now()}-${entry.name}`);
    const manifest = namespace.default;
    if (!manifest || manifest.id !== entry.name) {
      throw new Error(`Module directory ${entry.name} must declare the same id`);
    }
    if (!manifest.nav || typeof manifest.nav.order !== 'number' || !manifest.nav.label || !manifest.nav.icon) {
      throw new Error(`Module ${entry.name} requires nav.label, nav.icon and nav.order`);
    }
    entries.push({ id: manifest.id, order: manifest.nav.order, label: manifest.nav.label, icon: manifest.nav.icon });
  }
  entries.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  if (!entries.length) throw new Error('No modules discovered');
  const orders = new Set();
  for (const entry of entries) {
    if (orders.has(entry.order)) throw new Error(`Duplicate navigation order ${entry.order}`);
    orders.add(entry.order);
  }
  return entries;
}

export function renderModuleLoaders(entries) {
  const lines = entries.map(entry => `  '${entry.id}': () => import('../modules/${entry.id}/manifest.js')`).join(',\n');
  return `/* 由 scripts/generate-modules.js 生成，请勿手工编辑。 */\nexport const MODULE_LOADERS = Object.freeze({\n${lines}\n});\n`;
}

export function renderModuleIds(entries) {
  const ids = entries.map(entry => `'${entry.id}'`).join(', ');
  return `/* 由 scripts/generate-modules.js 生成，请勿手工编辑。 */\nexport const MODULE_IDS = Object.freeze([${ids}]);\nexport const DEFAULT_MODULE_ID = '${entries[0].id}';\n`;
}
