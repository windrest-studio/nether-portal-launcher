const DEFAULT_NAV_ORDER = 100;

function requireText(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Module manifest requires ${field}`);
  return value.trim();
}

function normalize(manifest) {
  if (!manifest || typeof manifest !== 'object') throw new Error('Module manifest must be an object');
  const id = requireText(manifest.id, 'an id');
  if (typeof manifest.load !== 'function') throw new Error(`Module ${id} requires a load function`);
  const nav = manifest.nav
    ? {
        label: requireText(manifest.nav.label, `nav.label for ${id}`),
        icon: requireText(manifest.nav.icon, `nav.icon for ${id}`),
        order: Number.isFinite(manifest.nav.order) ? manifest.nav.order : DEFAULT_NAV_ORDER
      }
    : null;
  const route = manifest.route
    ? { path: `/${id}`, ...manifest.route }
    : null;
  if (route) requireText(route.path, `route.path for ${id}`);
  return Object.freeze({
    id,
    title: manifest.title ? String(manifest.title) : nav?.label || id,
    nav,
    route,
    layout: Object.freeze({ mode: 'stage', ...(manifest.layout || {}) }),
    resources: Object.freeze(Array.isArray(manifest.resources) ? manifest.resources.slice() : []),
    load: manifest.load
  });
}

export function createRegistry() {
  const modules = new Map();
  const listeners = new Set();

  function notify() {
    for (const listener of listeners) listener(snapshot());
  }

  function register(manifest) {
    const entry = normalize(manifest);
    if (modules.has(entry.id)) throw new Error(`Module already registered: ${entry.id}`);
    if (entry.nav) {
      for (const existing of modules.values()) {
        if (existing.nav && existing.nav.order === entry.nav.order) {
          throw new Error(`Module ${entry.id} reuses navigation order ${entry.nav.order}`);
        }
      }
    }
    modules.set(entry.id, entry);
    notify();
    return entry;
  }

  async function discover(loaders = {}) {
    const entries = Object.entries(loaders);
    const loaded = await Promise.all(entries.map(async ([key, load]) => {
      const namespace = await load();
      const manifest = namespace?.default || namespace;
      if (manifest?.id && manifest.id !== key) {
        throw new Error(`Module slot ${key} declares a different id: ${manifest.id}`);
      }
      return manifest;
    }));
    loaded.sort((a, b) => (a?.nav?.order ?? DEFAULT_NAV_ORDER) - (b?.nav?.order ?? DEFAULT_NAV_ORDER));
    for (const manifest of loaded) register(manifest);
    return getAll();
  }

  function get(id) {
    return modules.get(id);
  }

  function getAll() {
    return [...modules.values()].sort((a, b) => (a.nav?.order ?? DEFAULT_NAV_ORDER) - (b.nav?.order ?? DEFAULT_NAV_ORDER));
  }

  function getNavItems() {
    return getAll()
      .filter(module => module.nav)
      .map(module => ({ id: module.id, label: module.nav.label, icon: module.nav.icon, order: module.nav.order, path: module.route?.path || `/${module.id}` }));
  }

  function getRoutes() {
    return getAll().filter(module => module.route).map(module => ({ id: module.id, path: module.route.path }));
  }

  function defaultId() {
    return getNavItems()[0]?.id || getAll()[0]?.id || '';
  }

  function snapshot() {
    return { modules: getAll(), navItems: getNavItems(), defaultId: defaultId() };
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener(snapshot());
    return () => listeners.delete(listener);
  }

  async function initAll() {
    for (const module of getAll()) {
      if (typeof module.init === 'function') await module.init();
    }
  }

  return Object.freeze({ register, discover, get, getAll, getNavItems, getRoutes, defaultId, snapshot, subscribe, initAll });
}
