import { join } from 'node:path';
import { contentDefinition, ContentIndex, normalizeCurseForgeProject, normalizeModrinthProject, pickInstallFile } from './resourceCatalog.js';
import { createModpackInstallPlan, inspectModpackArchive, writeModpackProfile } from './modpackService.js';
import { ensureDirectory } from '../storage/projectPaths.js';
import { optionalString, requireString, toSafeFileSegment } from '../../shared/validation.js';

function sortParam(sort) {
  return sort === 'hot' || sort === 'popular' ? 'downloads' : 'updated';
}

async function json(url, options = {}) {
  const response = await fetch(url, options);
  const text = await response.text();
  let parsed = {};
  try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = { text }; }
  if (!response.ok) throw new Error(parsed.error || parsed.message || `HTTP ${response.status}`);
  return parsed;
}

async function xml(url) {
  const response = await fetch(url);
  const text = await response.text();
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return text;
}

function pickLatest(items, limit = 80) {
  return [...items].filter(Boolean).slice(-limit).reverse();
}

export class ContentService {
  constructor(config, downloadQueue) {
    this.config = config;
    this.downloadQueue = downloadQueue;
    this.index = new ContentIndex();
    this.index.load().catch(error => console.warn('content index load failed', error.message));
  }

  async searchResources({ category = 'mods', query = '', sort = 'latest', version = '', loader = '', source = 'auto' }) {
    if (category === 'game') return this.listGameVersions();
    const definition = contentDefinition(category);
    const results = [];
    const useModrinth = source === 'auto' || source === 'modrinth';
    const useCurseForge = source === 'auto' || source === 'curseforge';
    if (useModrinth) {
      const facets = [[`project_type:${definition.projectType}`]];
      if (version) facets.push([`versions:${version}`]);
      if (loader && loader !== 'none') facets.push([`categories:${loader}`]);
      const url = new URL(`${this.config.content.modrinthApiBaseUrl}/search`);
      url.searchParams.set('query', optionalString(query));
      url.searchParams.set('facets', JSON.stringify(facets));
      url.searchParams.set('index', sortParam(sort));
      url.searchParams.set('limit', '36');
      const result = await json(url, { headers: { 'user-agent': this.config.network.userAgent } });
      results.push(...(result.hits || []).map(item => normalizeModrinthProject(item, category)));
    }
    if (useCurseForge) {
      const curse = await this.curseForgeSearch({ query, classId: definition.curseForgeClassId, pageSize: 24 }).catch(error => ({ enabled: false, error: error.message, results: [] }));
      results.push(...(curse.results || []).map(item => normalizeCurseForgeProject(item, category)));
    }
    return this.rankResources(results, sort).slice(0, 60);
  }

  rankResources(resources, sort) {
    const unique = new Map();
    for (const resource of resources) {
      const key = `${resource.source}:${resource.id}`;
      if (!unique.has(key)) unique.set(key, resource);
    }
    const list = [...unique.values()];
    if (sort === 'hot' || sort === 'popular') list.sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    else list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return list;
  }

  async listGameVersions() {
    const response = await fetch(this.config.minecraft.versionManifestUrl, { headers: { 'user-agent': this.config.network.userAgent } });
    if (!response.ok) throw new Error(`Version manifest HTTP ${response.status}`);
    const manifest = await response.json();
    return (manifest.versions || []).map(version => ({
      id: version.id,
      name: version.id,
      type: version.type,
      releasedAt: version.releaseTime,
      updatedAt: version.time,
      url: version.url,
      category: 'game',
      loaders: ['none', 'fabric', 'forge', 'neoforge', 'quilt', 'optifine'].map(loader => ({ id: loader, name: loader === 'none' ? 'None' : loader, compatible: true }))
    }));
  }

  async loaderMetadata(gameVersion = '') {
    const encoded = encodeURIComponent(gameVersion);
    const fabricUrl = gameVersion ? `${this.config.content.fabricMetaBaseUrl}/v2/versions/loader/${encoded}` : `${this.config.content.fabricMetaBaseUrl}/v2/versions/loader`;
    const quiltUrl = this.config.content.quiltMetaBaseUrl && gameVersion ? `${this.config.content.quiltMetaBaseUrl}/v3/versions/loader/${encoded}` : '';
    const fabric = await json(fabricUrl).catch(error => ({ error: error.message }));
    const quilt = quiltUrl ? await json(quiltUrl).catch(error => ({ error: error.message })) : { error: 'Quilt metadata endpoint is not configured' };
    const neoforgeXml = await xml(this.config.content.neoForgeMavenMetadataUrl).catch(error => `<error>${error.message}</error>`);
    const forgeXml = await xml(this.config.content.forgeMavenMetadataUrl).catch(error => `<error>${error.message}</error>`);
    const parseVersions = text => [...text.matchAll(/<version>([^<]+)<\/version>/g)].map(match => match[1]);
    const matchGame = version => !gameVersion || version.includes(gameVersion);
    return {
      fabric,
      quilt,
      neoforge: pickLatest(parseVersions(neoforgeXml).filter(matchGame)),
      forge: pickLatest(parseVersions(forgeXml).filter(matchGame)),
      optifine: { available: false, reason: 'Install OptiFine from a trusted file until a configured metadata feed is available' }
    };
  }

  async resourceDetails({ source = 'Modrinth', id, category = 'mods' }) {
    requireString(id, 'resource id');
    if (source === 'CurseForge') return this.curseForgeFileSummary(id, category);
    const project = await json(`${this.config.content.modrinthApiBaseUrl}/project/${encodeURIComponent(id)}`, { headers: { 'user-agent': this.config.network.userAgent } });
    const versions = await this.projectVersions({ source, id, category, includeChangelog: false });
    return { ...normalizeModrinthProject(project, category), body: project.body || '', versions };
  }

  async projectVersions({ source = 'Modrinth', id, category = 'mods', gameVersion = '', loader = '', includeChangelog = false }) {
    requireString(id, 'resource id');
    if (source === 'CurseForge') return [];
    const url = new URL(`${this.config.content.modrinthApiBaseUrl}/project/${encodeURIComponent(id)}/version`);
    if (gameVersion) url.searchParams.set('game_versions', JSON.stringify([gameVersion]));
    if (loader && loader !== 'none') url.searchParams.set('loaders', JSON.stringify([loader]));
    url.searchParams.set('featured', 'true');
    url.searchParams.set('include_changelog', includeChangelog ? 'true' : 'false');
    const versions = await json(url, { headers: { 'user-agent': this.config.network.userAgent } });
    return (Array.isArray(versions) ? versions : []).map(version => ({
      id: version.id,
      name: version.name || version.version_number,
      versionNumber: version.version_number,
      gameVersions: version.game_versions || [],
      loaders: version.loaders || [],
      datePublished: version.date_published,
      files: version.files || []
    }));
  }

  async installResource({ source = 'Modrinth', id, category = 'mods', gameVersion = '', loader = '', instanceDirectory = '' }) {
    if (!this.downloadQueue) throw new Error('Download queue is not available');
    if (source !== 'Modrinth') throw new Error('Only Modrinth resource installation is available without provider credentials');
    const details = await this.resourceDetails({ source, id, category });
    const versions = await this.projectVersions({ source, id, category, gameVersion, loader, includeChangelog: false });
    const version = versions[0] || details.versions?.[0];
    if (!version) throw new Error('No compatible resource version was found');
    const file = pickInstallFile(version.files);
    const definition = contentDefinition(category);
    const directory = instanceDirectory ? join(instanceDirectory, definition.directory) : join(process.cwd(), '.runtime', 'content', definition.directory, toSafeFileSegment(details.slug || details.id));
    await ensureDirectory(directory);
    const filename = toSafeFileSegment(file.filename || `${details.slug || details.id}.jar`);
    const path = join(directory, filename);
    const jobId = this.downloadQueue.enqueue({ type: category, name: details.name, url: file.url, sha1: file.hashes?.sha1 || '', size: file.size || 0, path });
    await this.downloadQueue.waitFor([jobId]);
    const job = this.downloadQueue.jobs.get(jobId);
    if (job.status !== 'complete') throw new Error(job.error || 'Resource download failed');
    const record = await this.index.add({ id: details.id, source, category, name: details.name, version: version.versionNumber, filename, path, sha1: file.hashes?.sha1 || '' });
    return { installed: true, job: { ...job, promise: undefined, controller: undefined }, record };
  }


  async removeInstalledResource({ id, path = '' }) {
    requireString(id, 'resource id');
    return this.index.remove(id, path);
  }

  async modpackManifest({ archivePath, targetDirectory }) {
    const summary = await inspectModpackArchive(archivePath);
    const directory = targetDirectory || join(process.cwd(), '.runtime', 'modpacks', toSafeFileSegment(summary.manifest.name));
    const plan = summary.source === 'Modrinth' ? createModpackInstallPlan(summary.manifest, directory) : [];
    const profile = await writeModpackProfile(directory, summary);
    return { ...summary, profile, plan };
  }

  async curseForgeSearch({ query = '', classId = 6, pageSize = 20 }) {
    const key = process.env[this.config.content.curseForgeApiKeyEnv];
    if (!key) return { enabled: false, results: [] };
    const url = new URL(`${this.config.content.curseForgeApiBaseUrl}/mods/search`);
    url.searchParams.set('gameId', '432');
    url.searchParams.set('classId', String(classId));
    url.searchParams.set('searchFilter', optionalString(query));
    url.searchParams.set('pageSize', String(pageSize));
    const result = await json(url, { headers: { 'x-api-key': key, accept: 'application/json' } });
    return { enabled: true, results: result.data || [] };
  }

  async curseForgeFileSummary(id, category) {
    return { id, source: 'CurseForge', category, versions: [], enabled: Boolean(process.env[this.config.content.curseForgeApiKeyEnv]) };
  }
}
