export function deriveLayout(navItems) {
  const count = Array.isArray(navItems) ? navItems.length : 0;
  return Object.freeze({
    hasNavigation: count > 0,
    hasFooter: count > 0,
    compact: count > 4,
    count
  });
}

export function applyModuleLayout(element, manifest) {
  if (!element || !manifest) return;
  element.dataset.module = manifest.id;
  element.dataset.layout = manifest.layout?.mode || 'stage';
  element.style.setProperty('--module-columns', String(manifest.layout?.columns || 1));
}

export function clearModuleLayout(element) {
  if (!element) return;
  delete element.dataset.module;
  delete element.dataset.layout;
  element.style.removeProperty('--module-columns');
}
