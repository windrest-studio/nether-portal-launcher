import { ROUTES } from '../../shared/constants.js';
import { redactConfig } from '../config.js';
import { requestMicrosoftDeviceCode, pollMicrosoftDeviceCode } from '../accounts/microsoftAuth.js';
import { discoverYggdrasil } from '../accounts/yggdrasilAuth.js';
import { summarizeModHealth } from '../minecraft/modConflictService.js';

export function registerApi(router, services) {
  const { config, accountStore, versionService, launcherService, contentService, downloadQueue, communityStore, updateService, settingsStore, instanceStore, backupService, serverStore, diagnosticService } = services;

  router.register('GET', ROUTES.health, async () => ({ body: { ok: true, name: config.app.name, version: config.app.version, time: new Date().toISOString() } }));

  router.register('GET', ROUTES.state, async () => ({ body: {
    app: { name: config.app.name, version: config.app.version },
    accounts: accountStore.listPublic(),
    installedVersions: await versionService.installedVersions(),
    downloads: downloadQueue.list(),
    instances: instanceStore.list(),
    servers: serverStore.list(),
    settings: settingsStore.snapshot(),
    content: contentService.index.list()
  }}));

  router.register('GET', ROUTES.settings, async () => ({ body: { config: redactConfig(config), user: settingsStore.snapshot() } }));
  router.register('POST', ROUTES.settings, async ({ body }) => ({ body: await settingsStore.update(body.group, body.values || {}) }));
  router.register('GET', ROUTES.interfaceProfile, async () => ({ body: settingsStore.interfaceProfile() }));

  router.register('GET', ROUTES.accounts, async () => ({ body: accountStore.listPublic() }));
  router.register('POST', ROUTES.accounts, async ({ body }) => {
    if (body.action === 'offline') return { body: await accountStore.addOffline(body.name, body.skin || null, body.model || 'steve') };
    if (body.action === 'select') return { body: await accountStore.selectAccount(body.id) };
    if (body.action === 'remove') return { body: await accountStore.removeAccount(body.id) };
    if (body.action === 'refresh') return { body: await accountStore.refreshAccount(body.id) };
    throw new Error('Unsupported account action');
  });

  router.register('POST', ROUTES.microsoftDevice, async () => ({ body: await requestMicrosoftDeviceCode(config) }));
  router.register('POST', ROUTES.microsoftPoll, async ({ body }) => {
    const result = await pollMicrosoftDeviceCode(config, body.deviceCode);
    if (!result.pending) await accountStore.addMicrosoft(result.account);
    return { body: result.pending ? result : accountStore.listPublic() };
  });

  router.register('POST', ROUTES.yggdrasil, async ({ body }) => ({ body: await accountStore.addYggdrasil(body) }));
  router.register('POST', ROUTES.yggdrasilMeta, async ({ body }) => ({ body: await discoverYggdrasil(body.serverUrl) }));

  router.register('GET', ROUTES.versions, async ({ url }) => {
    const force = url.searchParams.get('force') === 'true';
    const versions = force ? (await versionService.getManifest(true)).versions : await versionService.listVersions();
    return { body: versions };
  });

  router.register('POST', ROUTES.installVersionPlan, async ({ body }) => ({ body: await versionService.planVersionInstall(body.versionId) }));
  router.register('POST', ROUTES.installVersion, async ({ body }) => ({ body: await versionService.installVersion(body.versionId) }));
  router.register('POST', ROUTES.launchPlan, async ({ body }) => ({ body: await launcherService.buildLaunchPlan(body) }));
  router.register('POST', ROUTES.launch, async ({ body }) => ({ body: await launcherService.launch(body) }));

  router.register('GET', ROUTES.resources, async ({ url }) => ({ body: await contentService.searchResources({
    category: url.searchParams.get('category') || 'mods',
    query: url.searchParams.get('q') || '',
    sort: url.searchParams.get('sort') || 'latest',
    version: url.searchParams.get('version') || '',
    loader: url.searchParams.get('loader') || '',
    source: url.searchParams.get('source') || 'auto'
  }) }));
  router.register('GET', ROUTES.resourceDetails, async ({ url }) => ({ body: await contentService.resourceDetails({
    source: url.searchParams.get('source') || 'Modrinth',
    id: url.searchParams.get('id') || '',
    category: url.searchParams.get('category') || 'mods'
  }) }));
  router.register('POST', ROUTES.installResource, async ({ body }) => ({ body: await contentService.installResource(body) }));
  router.register('POST', ROUTES.removeResource, async ({ body }) => ({ body: await contentService.removeInstalledResource(body) }));
  router.register('POST', ROUTES.modpackManifest, async ({ body }) => ({ body: await contentService.modpackManifest(body) }));
  router.register('GET', ROUTES.loaders, async ({ url }) => ({ body: await contentService.loaderMetadata(url.searchParams.get('gameVersion') || '') }));

  router.register('GET', ROUTES.downloads, async () => ({ body: downloadQueue.list() }));
  router.register('POST', ROUTES.downloads, async ({ body }) => {
    if (body.action === 'cancel') return { body: downloadQueue.cancel(body.id) };
    throw new Error('Unsupported download action');
  });
  if (communityStore) {
    router.register('GET', ROUTES.community, async ({ url }) => ({
      body: communityStore.list({ filter: url.searchParams.get('filter') || 'recommended', sort: url.searchParams.get('sort') || 'latest' })
    }));
    router.register('POST', ROUTES.community, async ({ body }) => {
      if (body.action === 'create') return { body: await communityStore.create(body) };
      if (body.action === 'like') return { body: await communityStore.like(body.id) };
      if (body.action === 'comment') return { body: await communityStore.comment(body.id, body) };
      throw new Error('Unsupported community action');
    });
  }

  router.register('GET', ROUTES.instances, async () => {
    const state = instanceStore.list();
    const selected = instanceStore.selected();
    return { body: { ...state, selected, modHealth: summarizeModHealth(selected?.enabledMods || [], selected?.loader || 'none') } };
  });
  router.register('POST', ROUTES.instances, async ({ body }) => {
    if (body.action === 'create') return { body: await instanceStore.create(body) };
    if (body.action === 'select') return { body: await instanceStore.select(body.id) };
    if (body.action === 'update') return { body: await instanceStore.update(body.id, body.patch || {}) };
    if (body.action === 'duplicate') return { body: await instanceStore.duplicate(body.id, body.name) };
    if (body.action === 'remove') return { body: await instanceStore.remove(body.id, Boolean(body.removeFiles)) };
    throw new Error('Unsupported instance action');
  });

  router.register('GET', ROUTES.servers, async () => ({ body: serverStore.list() }));
  router.register('POST', ROUTES.servers, async ({ body }) => {
    if (body.action === 'add') return { body: await serverStore.add(body) };
    if (body.action === 'update') return { body: await serverStore.update(body.id, body.patch || {}) };
    if (body.action === 'remove') return { body: await serverStore.remove(body.id) };
    if (body.action === 'direct-connect') return { body: { arguments: serverStore.directConnectArguments(body.id) } };
    throw new Error('Unsupported server action');
  });

  router.register('GET', ROUTES.backups, async () => ({ body: backupService.list() }));
  router.register('POST', ROUTES.backups, async ({ body }) => {
    if (body.action === 'create') return { body: await backupService.create(body) };
    if (body.action === 'verify') return { body: await backupService.verify(body.id) };
    if (body.action === 'restore') return { body: await backupService.restore(body.id, body.targetDirectory) };
    if (body.action === 'remove') return { body: await backupService.remove(body.id) };
    throw new Error('Unsupported backup action');
  });

  router.register('GET', ROUTES.diagnostics, async ({ url }) => ({ body: await diagnosticService.snapshot({ javaPath: url.searchParams.get('javaPath') || '', gameDirectory: url.searchParams.get('gameDirectory') || '' }) }));
  router.register('GET', ROUTES.environment, async () => ({ body: { variables: settingsStore.snapshot().environment } }));
  router.register('GET', ROUTES.updates, async () => ({ body: await updateService.check() }));
}
