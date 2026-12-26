async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || response.statusText);
  return data;
}

function query(params = {}) {
  return new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ''))).toString();
}

export const api = {
  health: () => request('/api/health'),
  state: () => request('/api/state'),
  accounts: () => request('/api/accounts'),
  accountAction: body => request('/api/accounts', { method: 'POST', body }),
  microsoftDevice: () => request('/api/accounts/microsoft/device', { method: 'POST', body: {} }),
  microsoftPoll: deviceCode => request('/api/accounts/microsoft/poll', { method: 'POST', body: { deviceCode } }),
  yggdrasil: body => request('/api/accounts/yggdrasil', { method: 'POST', body }),
  yggdrasilMeta: serverUrl => request('/api/accounts/yggdrasil/meta', { method: 'POST', body: { serverUrl } }),
  versions: force => request(`/api/minecraft/versions${force ? '?force=true' : ''}`),
  installPlan: versionId => request('/api/minecraft/install-plan', { method: 'POST', body: { versionId } }),
  install: versionId => request('/api/minecraft/install', { method: 'POST', body: { versionId } }),
  launchPlan: body => request('/api/minecraft/launch-plan', { method: 'POST', body }),
  launch: body => request('/api/minecraft/launch', { method: 'POST', body }),
  resources: params => request(`/api/content/resources?${query(params)}`),
  resourceDetails: params => request(`/api/content/details?${query(params)}`),
  installResource: body => request('/api/content/install', { method: 'POST', body }),
  removeResource: body => request('/api/content/remove', { method: 'POST', body }),
  modpackManifest: body => request('/api/content/modpack', { method: 'POST', body }),
  loaders: gameVersion => request(`/api/content/loaders?${query({ gameVersion })}`),
  downloads: () => request('/api/downloads'),
  downloadAction: body => request('/api/downloads', { method: 'POST', body }),
  community: params => request(`/api/community?${query(params)}`),
  communityAction: body => request('/api/community', { method: 'POST', body }),
  updates: () => request('/api/updates'),
  settings: () => request('/api/settings'),
  updateSettings: (group, values) => request('/api/settings', { method: 'POST', body: { group, values } }),
  interfaceProfile: () => request('/api/interface/profile'),
  instances: () => request('/api/instances'),
  instanceAction: body => request('/api/instances', { method: 'POST', body }),
  backups: () => request('/api/backups'),
  backupAction: body => request('/api/backups', { method: 'POST', body }),
  servers: () => request('/api/servers'),
  serverAction: body => request('/api/servers', { method: 'POST', body }),
  diagnostics: params => request(`/api/diagnostics?${query(params || {})}`)
};
