function normalizePath(value) {
  if (!value) return '';
  let path = String(value).trim();
  const hashIndex = path.indexOf('#');
  if (hashIndex >= 0) path = path.slice(hashIndex + 1);
  path = path.replace(/^[a-z]+:\/\/[^/]+/i, '');
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/+$/, '');
  return path || '/';
}

export function createRouter(registry) {
  const table = new Map();
  for (const route of registry.getRoutes()) table.set(normalizePath(route.path), route.id);

  function idForPath(value) {
    return table.get(normalizePath(value)) || '';
  }

  function pathFor(id) {
    return registry.get(id)?.route?.path || `/${id}`;
  }

  function hrefFor(id) {
    return `#${pathFor(id)}`;
  }

  function readLocation(location) {
    const hash = location?.hash || '';
    const id = idForPath(hash) || idForPath(location?.pathname || '');
    return id && registry.get(id) ? id : registry.defaultId();
  }

  function size() {
    return table.size;
  }

  return Object.freeze({ idForPath, pathFor, hrefFor, readLocation, size });
}
