import { dirname, join } from 'node:path';
import { readJsonFile, writeJsonFile, ensureDirectory, fileExists } from '../storage/projectPaths.js';
import { createVersionDownloadPlan, createAssetDownloadPlan } from './downloadPlanner.js';
import { currentRuleContext } from './ruleEvaluator.js';
import { extractZipEntries, isMinecraftNativeEntry } from './zipExtractor.js';

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  return response.json();
}

export class VersionService {
  constructor(config, downloadQueue) {
    this.config = config;
    this.downloadQueue = downloadQueue;
    this.base = join(process.cwd(), config.minecraft.gameDirectory);
    this.metadata = join(process.cwd(), config.minecraft.metadataDirectory);
    this.directories = {
      versions: join(this.base, 'versions'),
      libraries: join(this.base, 'libraries'),
      assets: join(this.base, 'assets'),
      natives: join(this.base, 'natives')
    };
  }

  async ensureDirectories() {
    await Promise.all(Object.values(this.directories).map(ensureDirectory));
    await ensureDirectory(this.metadata);
  }

  async getManifest(force = false) {
    await this.ensureDirectories();
    const cachePath = join(this.metadata, 'version_manifest_v2.json');
    if (!force && await fileExists(cachePath)) return readJsonFile(cachePath, null);
    const manifest = await fetchJson(this.config.minecraft.versionManifestUrl, { 'user-agent': this.config.network.userAgent });
    await writeJsonFile(cachePath, manifest);
    return manifest;
  }

  async listVersions() {
    const manifest = await this.getManifest(false);
    return manifest.versions || [];
  }

  async getVersionJson(versionId) {
    await this.ensureDirectories();
    const manifest = await this.getManifest(false);
    const version = manifest.versions.find(item => item.id === versionId);
    if (!version) throw new Error(`Minecraft version not found: ${versionId}`);
    const target = join(this.directories.versions, versionId, `${versionId}.json`);
    if (await fileExists(target)) return readJsonFile(target, null);
    const json = await fetchJson(version.url, { 'user-agent': this.config.network.userAgent });
    await writeJsonFile(target, json);
    return json;
  }


  async planVersionInstall(versionId) {
    const context = currentRuleContext();
    const versionJson = await this.getVersionJson(versionId);
    const versionPlan = createVersionDownloadPlan(versionJson, this.directories, context);
    const assetIndexInfo = versionJson.assetIndex || {};
    const assetIndexPath = join(this.directories.assets, 'indexes', `${assetIndexInfo.id}.json`);
    const assetIndexItem = assetIndexInfo.url ? [{
      type: 'assetIndex',
      name: `${assetIndexInfo.id}.json`,
      url: assetIndexInfo.url,
      sha1: assetIndexInfo.sha1,
      size: assetIndexInfo.size,
      path: assetIndexPath
    }] : [];
    let assetCount = 0;
    let assetBytes = 0;
    if (assetIndexInfo.id && await fileExists(assetIndexPath)) {
      const assetIndex = await readJsonFile(assetIndexPath, { objects: {} });
      const assets = createAssetDownloadPlan(assetIndex, this.directories, this.config.minecraft.resourcesBaseUrl);
      assetCount = assets.length;
      assetBytes = assets.reduce((total, item) => total + Number(item.size || 0), 0);
    }
    const primaryItems = [...versionPlan, ...assetIndexItem];
    const totalBytes = primaryItems.reduce((total, item) => total + Number(item.size || 0), 0) + assetBytes;
    return {
      versionId,
      items: primaryItems.map(item => ({ type: item.type, name: item.name, path: item.path, size: item.size || 0, sha1: item.sha1 || '' })),
      assetCount,
      assetBytes,
      fileCount: primaryItems.length + assetCount,
      totalBytes
    };
  }

  async installVersion(versionId) {
    const context = currentRuleContext();
    const versionJson = await this.getVersionJson(versionId);
    const versionPlan = createVersionDownloadPlan(versionJson, this.directories, context);
    const assetIndexInfo = versionJson.assetIndex;
    const assetIndexPath = join(this.directories.assets, 'indexes', `${assetIndexInfo.id}.json`);
    const ids = [];
    ids.push(...await this.downloadQueue.enqueueMany(versionPlan));
    ids.push(this.downloadQueue.enqueue({ type: 'assetIndex', name: `${assetIndexInfo.id}.json`, url: assetIndexInfo.url, sha1: assetIndexInfo.sha1, size: assetIndexInfo.size, path: assetIndexPath }));
    await this.downloadQueue.waitFor(ids);
    const failures = ids.map(id => this.downloadQueue.jobs.get(id)).filter(job => job.status === 'failed');
    if (failures.length) throw new Error(failures.map(job => job.error).join('; '));
    const assetIndex = await readJsonFile(assetIndexPath, null);
    const assetIds = await this.downloadQueue.enqueueMany(createAssetDownloadPlan(assetIndex, this.directories, this.config.minecraft.resourcesBaseUrl));
    await this.downloadQueue.waitFor(assetIds);
    const assetFailures = assetIds.map(id => this.downloadQueue.jobs.get(id)).filter(job => job.status === 'failed');
    if (assetFailures.length) throw new Error(assetFailures.map(job => job.error).slice(0, 5).join('; '));
    const nativeDirectory = join(this.directories.natives, versionId);
    await ensureDirectory(nativeDirectory);
    for (const job of ids.map(id => this.downloadQueue.jobs.get(id)).filter(job => job.type === 'native' && job.status === 'complete')) {
      await extractZipEntries(job.path, nativeDirectory, isMinecraftNativeEntry);
    }
    await writeJsonFile(join(this.directories.versions, versionId, 'install-state.json'), { versionId, installedAt: new Date().toISOString(), assetCount: Object.keys(assetIndex.objects || {}).length });
    return { versionId, installed: true, files: ids.length + assetIds.length, nativeDirectory };
  }

  async installedVersions() {
    const manifest = await this.getManifest(false);
    const output = [];
    for (const version of manifest.versions || []) {
      const path = join(this.directories.versions, version.id, 'install-state.json');
      if (await fileExists(path)) output.push(await readJsonFile(path, null));
    }
    return output;
  }
}
