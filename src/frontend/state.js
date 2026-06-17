export const appState = {
  activeTab: 'home',
  selectedVersionId: '',
  versions: [],
  installedVersions: [],
  accounts: { selectedAccountId: '', accounts: [] },
  downloads: [],
  resources: [],
  community: [],
  settings: null,
  widgetVisible: true,
  downloadCategory: 'game',
  downloadSort: 'latest',
  communityFilter: 'recommended',
  listeners: new Set()
};

export function setState(patch) {
  Object.assign(appState, patch);
  for (const listener of appState.listeners) listener(appState);
}

export function subscribe(listener) {
  appState.listeners.add(listener);
  return () => appState.listeners.delete(listener);
}

export function selectedAccount() {
  return appState.accounts.accounts.find(account => account.id === appState.accounts.selectedAccountId) || null;
}
