import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ContentService } from '../src/backend/content/contentService.js';

class MemoryQueue {
  constructor() { this.jobs = new Map(); }
  enqueue(item) {
    const id = `job-${this.jobs.size + 1}`;
    this.jobs.set(id, { id, ...item, status: 'complete', receivedBytes: item.size || 0, totalBytes: item.size || 0 });
    return id;
  }
  async waitFor(ids) { return ids.map(id => this.jobs.get(id)); }
}

function response(data) {
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
}

test('content service normalizes and installs a Modrinth resource', async () => {
  const previousFetch = globalThis.fetch;
  const previousCwd = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), 'npl-content-'));
  process.chdir(dir);
  try {
    const config = {
      network: { userAgent: 'test' },
      content: {
        modrinthApiBaseUrl: 'https://api.modrinth.test/v2',
        curseForgeApiKeyEnv: 'CURSEFORGE_API_KEY',
        curseForgeApiBaseUrl: 'https://curse.test',
        fabricMetaBaseUrl: 'https://fabric.test',
        forgeMavenMetadataUrl: 'https://forge.test/maven-metadata.xml',
        neoForgeMavenMetadataUrl: 'https://neoforge.test/maven-metadata.xml'
      },
      minecraft: { versionManifestUrl: 'https://minecraft.test/manifest.json' }
    };
    globalThis.fetch = async url => {
      const text = String(url);
      if (text.includes('/search')) return response({ hits: [{ project_id: 'sodium', slug: 'sodium', title: 'Sodium', author: 'jelly', downloads: 10, date_modified: '2026-01-01', categories: ['fabric'], versions: ['1.21.6'] }] });
      if (text.includes('/project/sodium/version')) return response([{ id: 'v1', version_number: '1.0.0', game_versions: ['1.21.6'], loaders: ['fabric'], files: [{ primary: true, filename: 'sodium.jar', url: 'https://cdn.test/sodium.jar', size: 12, hashes: { sha1: createHash('sha1').update('x').digest('hex') } }] }]);
      if (text.includes('/project/sodium')) return response({ project_id: 'sodium', id: 'sodium', slug: 'sodium', title: 'Sodium', author: 'jelly', downloads: 10, date_modified: '2026-01-01' });
      throw new Error(`Unexpected URL ${text}`);
    };
    const service = new ContentService(config, new MemoryQueue());
    await service.index.load();
    const resources = await service.searchResources({ category: 'mods', query: 'sodium', loader: 'fabric' });
    assert.equal(resources[0].name, 'Sodium');
    const installed = await service.installResource({ id: 'sodium', category: 'mods', loader: 'fabric' });
    assert.equal(installed.installed, true);
    assert.equal(service.index.list()[0].name, 'Sodium');
  } finally {
    globalThis.fetch = previousFetch;
    process.chdir(previousCwd);
    await rm(dir, { recursive: true, force: true });
  }
});
