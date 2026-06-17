export function inspectModConflicts(mods, loader) {
  const enabled = Array.isArray(mods) ? mods.filter(mod => mod.enabled !== false) : [];
  const byId = new Map(enabled.map(mod => [String(mod.id), mod]));
  const conflicts = [];
  for (const mod of enabled) {
    const modId = String(mod.id);
    const modLoader = mod.loader || 'any';
    if (loader && modLoader !== 'any' && modLoader !== loader) {
      conflicts.push({ kind: 'loaderMismatch', modId, relatedId: '', message: `${mod.name || modId} requires ${modLoader}` });
    }
    for (const dependencyId of Object.keys(mod.dependencies || {})) {
      if (!byId.has(dependencyId)) conflicts.push({ kind: 'missingDependency', modId, relatedId: dependencyId, message: `${mod.name || modId} requires ${dependencyId}` });
    }
    for (const conflictId of mod.conflicts || []) {
      if (byId.has(conflictId)) conflicts.push({ kind: 'declaredConflict', modId, relatedId: conflictId, message: `${mod.name || modId} conflicts with ${conflictId}` });
    }
  }
  return conflicts;
}

export function summarizeModHealth(mods, loader) {
  const conflicts = inspectModConflicts(mods, loader);
  return {
    total: Array.isArray(mods) ? mods.length : 0,
    enabled: Array.isArray(mods) ? mods.filter(mod => mod.enabled !== false).length : 0,
    conflicts,
    status: conflicts.length === 0 ? 'healthy' : 'attention'
  };
}
