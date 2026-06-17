function sortParam(sort) {
  return sort === 'hot' ? 'downloads' : 'updated';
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

export class ContentService {
  constructor(config) {
    this.config = config;
  }

  async searchResources({ category = 'mods', query = '', sort = 'latest', version = '' }) {
    if (category === 'game') return this.listGameVersions();
    const projectType = category === 'modpacks' ? 'modpack' : category === 'shaders' ? 'shader' : category === 'controls' ? 'resourcepack' : 'mod';
    const facets = [[`project_type:${projectType}`]];
    if (version) facets.push([`versions:${version}`]);
    const url = new URL(`${this.config.content.modrinthApiBaseUrl}/search`);
    url.searchParams.set('query', query);
    url.searchParams.set('facets', JSON.stringify(facets));
    url.searchParams.set('index', sortParam(sort));
    url.searchParams.set('limit', '30');
    const result = await json(url, { headers: { 'user-agent': this.config.network.userAgent } });
    return (result.hits || []).map(item => ({
      id: item.project_id,
      slug: item.slug,
      source: 'Modrinth',
      name: item.title,
      author: item.author,
      description: item.description,
      iconUrl: item.icon_url,
      downloads: item.downloads,
      updatedAt: item.date_modified,
      category
    }));
  }

  async listGameVersions() {
    const response = await fetch(this.config.minecraft.versionManifestUrl, { headers: { 'user-agent': this.config.network.userAgent } });
    if (!response.ok) throw new Error(`Version manifest HTTP ${response.status}`);
    const manifest = await response.json();
    return manifest.versions.map(version => ({ id: version.id, name: version.id, type: version.type, releasedAt: version.releaseTime, updatedAt: version.time, url: version.url, category: 'game' }));
  }

  async loaderMetadata(gameVersion = '') {
    const fabricUrl = gameVersion ? `${this.config.content.fabricMetaBaseUrl}/v2/versions/loader/${encodeURIComponent(gameVersion)}` : `${this.config.content.fabricMetaBaseUrl}/v2/versions/loader`;
    const fabric = await json(fabricUrl).catch(error => ({ error: error.message }));
    const neoforgeXml = await xml(this.config.content.neoForgeMavenMetadataUrl).catch(error => `<error>${error.message}</error>`);
    const forgeXml = await xml(this.config.content.forgeMavenMetadataUrl).catch(error => `<error>${error.message}</error>`);
    const parseVersions = text => [...text.matchAll(/<version>([^<]+)<\/version>/g)].map(match => match[1]).slice(-80).reverse();
    return { fabric, neoforge: parseVersions(neoforgeXml), forge: parseVersions(forgeXml) };
  }

  async curseForgeSearch({ query = '', classId = 6, pageSize = 20 }) {
    const key = process.env[this.config.content.curseForgeApiKeyEnv];
    if (!key) return { enabled: false, results: [] };
    const url = new URL(`${this.config.content.curseForgeApiBaseUrl}/mods/search`);
    url.searchParams.set('gameId', '432');
    url.searchParams.set('classId', String(classId));
    url.searchParams.set('searchFilter', query);
    url.searchParams.set('pageSize', String(pageSize));
    const result = await json(url, { headers: { 'x-api-key': key, accept: 'application/json' } });
    return { enabled: true, results: result.data || [] };
  }
}
