import { MODULE_IDS } from './modules.js';

export const PROJECT_NAME = 'Nether Portal Launcher';
export const PROJECT_VERSION = '0.12.3';
export const STATE_FILE = 'state.json';
export const ACCOUNTS_FILE = 'accounts.vault.json';
export const COMMUNITY_FILE = 'community.json';
export const DOWNLOAD_STATE_FILE = 'downloads.json';
export const SETTINGS_STATE_FILE = 'settings.json';
export const INSTANCES_FILE = 'instances.json';
export const SERVERS_FILE = 'servers.json';
export const BACKUP_INDEX_FILE = 'backups.json';
export const CONTENT_INDEX_FILE = 'content-index.json';
export const ROUTES = Object.freeze({
  health: '/api/health',
  state: '/api/state',
  accounts: '/api/accounts',
  microsoftDevice: '/api/accounts/microsoft/device',
  microsoftPoll: '/api/accounts/microsoft/poll',
  yggdrasil: '/api/accounts/yggdrasil',
  yggdrasilMeta: '/api/accounts/yggdrasil/meta',
  versions: '/api/minecraft/versions',
  installVersion: '/api/minecraft/install',
  installVersionPlan: '/api/minecraft/install-plan',
  launchPlan: '/api/minecraft/launch-plan',
  launch: '/api/minecraft/launch',
  resources: '/api/content/resources',
  resourceDetails: '/api/content/details',
  installResource: '/api/content/install',
  removeResource: '/api/content/remove',
  modpackManifest: '/api/content/modpack',
  loaders: '/api/content/loaders',
  downloads: '/api/downloads',
  community: '/api/community',
  updates: '/api/updates',
  settings: '/api/settings',
  instances: '/api/instances',
  backups: '/api/backups',
  servers: '/api/servers',
  diagnostics: '/api/diagnostics',
  environment: '/api/environment',
  interfaceProfile: '/api/interface/profile'
});
export const NAV_ITEMS = MODULE_IDS;
export const DOWNLOAD_CATEGORIES = Object.freeze(['game', 'mods', 'modpacks', 'shaders', 'controls']);
export const SETTINGS_GROUPS = Object.freeze([
  'general',
  'accounts',
  'game',
  'mods-packs',
  'downloads',
  'interface',
  'performance',
  'advanced'
]);
export const LEGACY_SETTINGS_GROUPS = Object.freeze([
  'accounts-skins',
  'java-runtime',
  'launch-instances',
  'window-performance',
  'appearance-language',
  'downloads-network',
  'content-loaders',
  'backup-restore',
  'environment-variables',
  'servers-authentication',
  'debug-logs',
  'updates-shortcuts'
]);
export const MANAGEMENT_GROUPS = Object.freeze(['instances', 'mods', 'resourcepacks', 'shaderpacks', 'worlds', 'servers', 'modpacks']);
export const LOADER_TYPES = Object.freeze(['none', 'fabric', 'forge', 'neoforge', 'quilt', 'optifine']);
export const OS_NAMES = Object.freeze({
  win32: 'windows',
  darwin: 'osx',
  linux: 'linux',
  freebsd: 'linux',
  openbsd: 'linux'
});
