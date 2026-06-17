import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { ensureDirectory, writeJsonFile } from '../storage/projectPaths.js';
import { nowIso, requireString, toSafeFileSegment } from '../../shared/validation.js';

function readUInt(buffer, offset, bytes) {
  return bytes === 2 ? buffer.readUInt16LE(offset) : buffer.readUInt32LE(offset);
}

export function readZipTextEntries(buffer, wantedNames = []) {
  const wanted = new Set(wantedNames);
  const entries = new Map();
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) break;
    const method = readUInt(buffer, offset + 8, 2);
    const compressedSize = readUInt(buffer, offset + 18, 4);
    const uncompressedSize = readUInt(buffer, offset + 22, 4);
    const nameLength = readUInt(buffer, offset + 26, 2);
    const extraLength = readUInt(buffer, offset + 28, 2);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const name = buffer.slice(nameStart, nameStart + nameLength).toString('utf8');
    const data = buffer.slice(dataStart, dataStart + compressedSize);
    if (wanted.size === 0 || wanted.has(name)) {
      let content;
      if (method === 0) content = data;
      else if (method === 8) content = inflateRawSync(data, { finishFlush: 2 });
      else throw new Error(`Unsupported zip compression method ${method} for ${name}`);
      if (content.length !== uncompressedSize && uncompressedSize !== 0) throw new Error(`Zip entry length mismatch for ${name}`);
      entries.set(name, content.toString('utf8'));
    }
    offset = dataStart + compressedSize;
  }
  return entries;
}

export function parseModrinthManifest(text) {
  const manifest = JSON.parse(text);
  if (manifest.formatVersion !== 1) throw new Error('Unsupported Modrinth modpack format');
  if (!manifest.name || !Array.isArray(manifest.files)) throw new Error('Modrinth modpack manifest is incomplete');
  return {
    name: manifest.name,
    versionId: manifest.versionId || '',
    summary: manifest.summary || '',
    dependencies: manifest.dependencies || {},
    files: manifest.files.map(file => ({
      path: file.path,
      hashes: file.hashes || {},
      env: file.env || {},
      downloads: file.downloads || [],
      size: Number(file.fileSize || file.size || 0)
    }))
  };
}

export function createModpackInstallPlan(manifest, targetDirectory) {
  const safeName = toSafeFileSegment(manifest.name);
  return manifest.files.map(file => {
    if (!file.path || !Array.isArray(file.downloads) || file.downloads.length === 0) throw new Error(`Modpack file ${file.path || safeName} has no download source`);
    return {
      type: 'modpackFile',
      name: basename(file.path),
      url: file.downloads[0],
      sha1: file.hashes.sha1 || '',
      size: file.size,
      path: join(targetDirectory, file.path)
    };
  });
}

export async function inspectModpackArchive(archivePath) {
  const data = await readFile(archivePath);
  const entries = readZipTextEntries(data, ['modrinth.index.json', 'manifest.json']);
  const modrinth = entries.get('modrinth.index.json');
  if (modrinth) return { source: 'Modrinth', manifest: parseModrinthManifest(modrinth), sha256: createHash('sha256').update(data).digest('hex') };
  const curse = entries.get('manifest.json');
  if (!curse) throw new Error('No supported modpack manifest found');
  const parsed = JSON.parse(curse);
  return {
    source: 'CurseForge',
    manifest: {
      name: parsed.name || parsed.slug || 'Imported Modpack',
      versionId: parsed.version || '',
      summary: parsed.author ? `Created by ${parsed.author}` : '',
      dependencies: { minecraft: parsed.minecraft?.version || '' },
      files: (parsed.files || []).map(file => ({ path: `mods/${file.projectID}-${file.fileID}.jar`, hashes: {}, downloads: [], size: 0, curseForge: file }))
    },
    sha256: createHash('sha256').update(data).digest('hex')
  };
}

export async function writeModpackProfile(targetDirectory, summary) {
  await ensureDirectory(targetDirectory);
  const profile = {
    name: requireString(summary.manifest.name, 'modpack name'),
    source: summary.source,
    versionId: summary.manifest.versionId,
    dependencies: summary.manifest.dependencies,
    fileCount: summary.manifest.files.length,
    archiveSha256: summary.sha256,
    importedAt: nowIso()
  };
  await writeJsonFile(join(targetDirectory, 'modpack-profile.json'), profile);
  return profile;
}
