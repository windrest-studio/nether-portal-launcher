import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { loadConfig } from './backend/config.js';
import { AccountStore } from './backend/accounts/accountStore.js';
import { DownloadQueue } from './backend/downloads/downloadQueue.js';
import { VersionService } from './backend/minecraft/versionService.js';
import { LauncherService } from './backend/minecraft/launcher.js';
import { ContentService } from './backend/content/contentService.js';
import { UpdateService } from './backend/updates/updateService.js';
import { SettingsStore } from './backend/settings/settingsStore.js';
import { InstanceStore } from './backend/instances/instanceStore.js';
import { BackupService } from './backend/backup/backupService.js';
import { ServerStore } from './backend/servers/serverStore.js';
import { DiagnosticService } from './backend/diagnostics/diagnosticService.js';
import { Router } from './backend/http/router.js';
import { registerApi } from './backend/http/apiHandlers.js';

async function loadOptionalService(specifier, exportName) {
  try {
    const namespace = await import(specifier);
    const Service = namespace[exportName];
    if (typeof Service !== 'function') return null;
    return new Service();
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND') return null;
    throw error;
  }
}

export async function start() {
  const config = await loadConfig();
  const accountStore = new AccountStore(config);
  await accountStore.load();
  const downloadQueue = new DownloadQueue(config);
  const versionService = new VersionService(config, downloadQueue);
  const launcherService = new LauncherService(config, versionService, accountStore);
  const contentService = new ContentService(config, downloadQueue);
  await contentService.index.load();
  const communityStore = await loadOptionalService('./backend/community/communityStore.js', 'CommunityStore');
  if (communityStore) await communityStore.load();
  const updateService = new UpdateService(config);
  const settingsStore = new SettingsStore();
  await settingsStore.load();
  const instanceStore = new InstanceStore();
  await instanceStore.load();
  const backupService = new BackupService();
  await backupService.load();
  const serverStore = new ServerStore();
  await serverStore.load();
  const diagnosticService = new DiagnosticService(config);
  const router = new Router(config);
  registerApi(router, { config, accountStore, downloadQueue, versionService, launcherService, contentService, communityStore, updateService, settingsStore, instanceStore, backupService, serverStore, diagnosticService });
  const server = await router.listen();
  console.log(`${config.app.name} ${config.app.version} is available at http://${config.app.host}:${config.app.port}`);
  return { server, config };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  start().catch(error => {
    console.error(error.stack || error.message);
    process.exit(1);
  });
}
