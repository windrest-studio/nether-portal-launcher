import { CONTENT_INDEX_FILE } from '../../shared/constants.js';
import { nowIso, requireString, toSafeFileSegment } from '../../shared/validation.js';
import { ensureDirectory, readJsonFile, writeJsonFile } from '../storage/projectPaths.js';
import { join } from 'node:path';
import { rm } from 'node:fs/promises';

export const CONTENT_TYPES = Object.freeze({
  mods: { projectType: 'mod', directory: 'mods', curseForgeClassId: 6, title: 'Mods' },
  modpacks: { projectType: 'modpack', directory: 'modpacks', curseForgeClassId: 4471, title: 'Modpacks' },
  shaders: { projectType: 'shader', directory: 'shaderpacks', curseForgeClassId: 6552, title: 'Shaders' },
  controls: { projectType: 'resourcepack', directory: 'control-layouts', curseForgeClassId: 12, title: 'Control layouts' }
});

export function contentDefinition(category) {
  return CONTENT_TYPES[category] || CONTENT_TYPES.mods;
}

export function normalizeModrinthProject(item, category) {
  return {
    id: item.project_id || item.id,
    slug: item.slug || item.project_id || item.id,
    source: 'Modrinth',
    category,
    name: item.title || item.slug || item.project_id,
    author: item.author || 'Modrinth',
    description: item.description || '',
    iconUrl: item.icon_url || '',
    downloads: Number(item.downloads || 0),
    follows: Number(item.follows || 0),
    updatedAt: item.date_modified || item.updated || item.published || '',
    createdAt: item.date_created || item.published || '',
    clientSide: item.client_side || '',
    serverSide: item.server_side || '',
    loaders: Array.isArray(item.categories) ? item.categories.filter(value => ['fabric', 'forge', 'neoforge', 'quilt', 'liteloader', 'rift'].includes(value)) : [],
    gameVersions: Array.isArray(item.versions) ? item.versions : [],
    projectUrl: item.slug ? `https://modrinth.com/${contentDefinition(category).projectType}/${item.slug}` : ''
  };
}

export function normalizeCurseForgeProject(item, category) {
  return {
    id: String(item.id),
    slug: item.slug || String(item.id),
    source: 'CurseForge',
    category,
    name: item.name || item.slug || String(item.id),
    author: item.authors?.[0]?.name || 'CurseForge',
    description: item.summary || '',
    iconUrl: item.logo?.thumbnailUrl || item.logo?.url || '',
    downloads: Number(item.downloadCount || 0),
    follows: 0,
    updatedAt: item.dateModified || item.dateReleased || '',
    createdAt: item.dateCreated || '',
    clientSide: '',
    serverSide: '',
    loaders: [],
    gameVersions: Array.isArray(item.latestFilesIndexes) ? [...new Set(item.latestFilesIndexes.map(entry => entry.gameVersion).filter(Boolean))] : [],
    projectUrl: item.links?.websiteUrl || ''
  };
}

export function pickInstallFile(files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error('Resource version has no downloadable files');
  const primary = files.find(file => file.primary) || files[0];
  if (!primary?.url) throw new Error('Resource file is missing a download URL');
  return primary;
}

export class ContentIndex {
  constructor() {
    this.path = join(process.cwd(), '.runtime', CONTENT_INDEX_FILE);
    this.state = { installed: [] };
  }

  async load() {
    this.state = await readJsonFile(this.path, { installed: [] });
    if (!Array.isArray(this.state.installed)) this.state.installed = [];
  }

  async add(record) {
    if (!this.state.installed) await this.load();
    const clean = {
      id: requireString(record.id, 'resource id'),
      source: requireString(record.source, 'resource source'),
      category: requireString(record.category, 'resource category'),
      name: requireString(record.name, 'resource name'),
      version: record.version || '',
      filename: toSafeFileSegment(record.filename || `${record.name}.jar`),
      path: requireString(record.path, 'resource path'),
      sha1: record.sha1 || '',
      installedAt: nowIso()
    };
    this.state.installed = this.state.installed.filter(item => !(item.id === clean.id && item.filename === clean.filename));
    this.state.installed.unshift(clean);
    await ensureDirectory(join(process.cwd(), '.runtime'));
    await writeJsonFile(this.path, this.state);
    return clean;
  }


  async remove(id, path = '') {
    const before = this.state.installed || [];
    const target = before.find(item => item.id === id && (!path || item.path === path));
    if (!target) throw new Error('Installed resource not found');
    this.state.installed = before.filter(item => !(item.id === target.id && item.path === target.path));
    await writeJsonFile(this.path, this.state);
    await rm(target.path, { force: true }).catch(error => console.warn('resource file removal failed', error.message));
    return { removed: true, resource: target };
  }

  list() {
    return [...(this.state.installed || [])];
  }
}
