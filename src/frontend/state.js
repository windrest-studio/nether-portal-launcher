import { DEFAULT_MODULE_ID } from '../shared/modules.js';

export const appState = {
  activeTab: DEFAULT_MODULE_ID,
  launchDetail: null,
  downloadDetail: null,
  selectedVersionId: '',
  versions: [],
  installedVersions: [],
  accounts: { selectedAccountId: '', accounts: [] },
  downloads: [],
  resources: [],
  content: [],
  community: [],
  instances: { selectedInstanceId: '', instances: [], selected: null, modHealth: { total: 0, enabled: 0, conflicts: [], status: 'healthy' } },
  servers: [],
  settings: null,
  interfaceProfile: null,
  widgetVisible: true,
  widget: { visible: true, background: 'glass', opacity: 52, display: 'both', x: null, y: null },
  updateInfo: null,
  downloadCategory: 'game',
  downloadSort: 'latest',
  downloadQuery: '',
  downloadSource: 'auto',
  communityTab: 'recommended',
  communityFilter: 'recommended',
  communitySort: 'latest',
  communityType: 'all',
  managementGroup: 'instances',
  settingsGroup: 'system',
  viewport: { className: 'desktop', orientation: 'landscape', coarsePointer: false },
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

export function selectedInstance() {
  return appState.instances.selected || appState.instances.instances.find(instance => instance.id === appState.instances.selectedInstanceId) || null;
}

export function selectedRuntime() {
  const instance = selectedInstance();
  const settings = appState.settings?.user || appState.settings || {};
  const runtime = settings.runtime || {};
  return {
    javaPath: instance?.javaPath || runtime.perVersionJavaPath?.[instance?.versionId || appState.selectedVersionId] || runtime.globalJavaPath || '',
    minMemoryMb: instance?.memoryMinMb || runtime.minMemoryMb || 1024,
    maxMemoryMb: instance?.memoryMaxMb || runtime.maxMemoryMb || 4096,
    jvmArguments: runtime.jvmArguments || ''
  };
}
