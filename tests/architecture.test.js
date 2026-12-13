import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRegistry } from '../src/frontend/core/registry.js';
import { MODULE_LOADERS } from '../src/frontend/core/manifests.js';
import { createRouter } from '../src/frontend/core/router.js';
import { createNavigation } from '../src/frontend/core/navigation.js';
import { deriveLayout } from '../src/frontend/core/layout.js';
import { createEngineLoader, ENGINE_MODES } from '../src/frontend/core/engine-loader.js';
import { hasIcon } from '../src/frontend/icons.js';
import { createNavigationMarkup } from '../src/frontend/components/navigationMarkup.js';
import { isExcluded, parseExcludeList, selectIncluded } from '../scripts/publish-filter.js';
import { readModuleCatalog, renderModuleLoaders } from '../scripts/module-catalog.js';

const modulesDir = join(process.cwd(), 'src', 'frontend', 'modules');

test('registry discovers every module in navigation order', async () => {
  const catalog = await readModuleCatalog(modulesDir);
  const registry = createRegistry();
  await registry.discover(MODULE_LOADERS);
  assert.deepEqual(registry.getNavItems().map(item => item.id), catalog.map(entry => entry.id));
  assert.equal(registry.getRoutes().length, catalog.length);
  assert.equal(registry.defaultId(), catalog[0].id);
  assert.ok(registry.snapshot().modules.every(module => module.route && module.layout));
});

test('registry rejects duplicate ids', async () => {
  const registry = createRegistry();
  await registry.discover({ home: MODULE_LOADERS.home });
  await assert.rejects(() => registry.discover({ home: MODULE_LOADERS.home }), /already registered/);
});

test('router resolves hash, path and unknown routes', async () => {
  const registry = createRegistry();
  await registry.discover(MODULE_LOADERS);
  const router = createRouter(registry);
  assert.equal(router.idForPath('#/download'), 'download');
  assert.equal(router.idForPath('/manage'), 'manage');
  assert.equal(router.idForPath('/missing'), '');
  assert.equal(router.readLocation({ hash: '#/community', pathname: '/' }), 'community');
  assert.equal(router.readLocation({ hash: '#/missing', pathname: '/' }), 'home');
  assert.equal(router.hrefFor('settings'), '#/settings');
});

test('navigation state follows registered modules', async () => {
  const registry = createRegistry();
  await registry.discover(MODULE_LOADERS);
  const navigation = createNavigation(registry);
  const ids = registry.getNavItems().map(item => item.id);
  assert.equal(navigation.getActive(), ids[0]);
  assert.equal(navigation.setActive(ids[1]), true);
  assert.equal(navigation.setActive('missing'), false);
  assert.equal(navigation.items().length, ids.length);
});

test('layout derives visibility from navigation items', async () => {
  const registry = createRegistry();
  await registry.discover(MODULE_LOADERS);
  const layout = deriveLayout(registry.getNavItems());
  assert.equal(layout.hasNavigation, true);
  assert.equal(layout.compact, registry.getNavItems().length > 4);
  assert.equal(deriveLayout([]).hasNavigation, false);
});

test('navigation markup is generated from manifests and icons', async () => {
  const registry = createRegistry();
  await registry.discover(MODULE_LOADERS);
  const items = registry.getNavItems();
  const active = items[1].id;
  const markup = createNavigationMarkup(items, { activeId: active });
  assert.match(markup, new RegExp(`data-tab="${items[0].id}"`));
  assert.match(markup, new RegExp(`data-tab="${items.at(-1).id}"`));
  assert.match(markup, new RegExp(`aria-current="page"[^>]*data-tab="${active}"|data-tab="${active}"[^>]*aria-current="page"`));
  assert.doesNotMatch(markup, /data-tab="pages"/);
});

test('every declared module icon resolves to an asset', async () => {
  for (const entry of await readModuleCatalog(modulesDir)) {
    assert.equal(hasIcon(entry.icon), true, `${entry.id} icon ${entry.icon}`);
  }
});

test('module catalog renders a loader map from directory contents', async () => {
  const catalog = await readModuleCatalog(modulesDir);
  const rendered = renderModuleLoaders(catalog);
  for (const entry of catalog) assert.match(rendered, new RegExp(`${entry.id}/manifest\\.js`));
  assert.equal((rendered.match(/manifest\.js/g) || []).length, catalog.length);
});

test('excluding a module removes it from the generated catalog', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'npl-modules-'));
  try {
    const root = join(dir, 'src');
    for (const id of ['home', 'download']) {
      const moduleDir = join(root, 'modules', id);
      await mkdir(moduleDir, { recursive: true });
      await writeFile(join(moduleDir, 'manifest.js'), `export default { id: '${id}', nav: { label: '${id}', icon: '${id}', order: ${id === 'home' ? 10 : 20} }, route: { path: '/${id}' }, load: () => import('./page.js') };\n`);
      await writeFile(join(moduleDir, 'page.js'), 'export function render() {}\n');
    }
    await mkdir(join(root, 'core'), { recursive: true });
    const catalog = await readModuleCatalog(join(root, 'modules'));
    const loaderPath = join(root, 'core', 'manifests.js');
    await writeFile(loaderPath, renderModuleLoaders(catalog));
    const namespace = await import(pathToFileURL(loaderPath).href);
    const registry = createRegistry();
    await registry.discover(namespace.MODULE_LOADERS);
    assert.deepEqual(registry.getNavItems().map(item => item.id), ['home', 'download']);
    assert.equal(registry.get('community'), undefined);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('publish filter removes official-only and engine paths', async () => {
  const patterns = parseExcludeList(await readFile(join(process.cwd(), '.publish-exclude'), 'utf8'));
  assert.equal(isExcluded('src/frontend/modules/community/page.js', patterns), true);
  assert.equal(isExcluded('src/backend/community/communityStore.js', patterns), true);
  assert.equal(isExcluded('engine/crates/core/src/lib.rs', patterns), true);
  assert.equal(isExcluded('src/frontend/modules/home/page.js', patterns), false);
  assert.deepEqual(selectIncluded(['src/main.js', 'engine/Cargo.toml', 'src/backend/community/communityStore.js'], patterns), ['src/main.js']);
});

test('engine loader exposes the active local launch contract', async () => {
  const calls = [];
  const loader = createEngineLoader({
    launchPlan: async options => ({ plan: options }),
    launch: async options => {
      calls.push(options);
      return { pid: 7 };
    }
  });
  assert.equal(loader.mode, ENGINE_MODES.LOCAL_JAVA);
  assert.equal(loader.capabilities().wasmRuntime, false);
  assert.deepEqual(await loader.plan({ versionId: '1.21' }), { plan: { versionId: '1.21' } });
  assert.deepEqual(await loader.launch({ versionId: '1.21' }), { pid: 7 });
  assert.equal(calls.length, 1);
});
