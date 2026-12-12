export function createNavigation(registry) {
  let activeId = registry.defaultId();
  const listeners = new Set();

  function items() {
    return registry.getNavItems();
  }

  function notify() {
    const state = { items: items(), activeId };
    for (const listener of listeners) listener(state);
  }

  function setActive(id) {
    if (!registry.get(id)) return false;
    if (id === activeId) return true;
    activeId = id;
    notify();
    return true;
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener({ items: items(), activeId });
    return () => listeners.delete(listener);
  }

  return Object.freeze({ items, setActive, subscribe, getActive: () => activeId });
}
