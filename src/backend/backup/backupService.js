import { randomUUID, createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import { BACKUP_INDEX_FILE } from '../../shared/constants.js';
import { ensureDirectory, readJsonFile, writeJsonFile, fileExists } from '../storage/projectPaths.js';
import { nowIso } from '../../shared/validation.js';

async function hashFile(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

async function listFiles(root) {
  const output = [];
  if (!(await fileExists(root))) return output;
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else output.push(path);
    }
  }
  await walk(root);
  return output;
}

export class BackupService {
  constructor() {
    this.indexPath = join(process.cwd(), '.runtime', BACKUP_INDEX_FILE);
    this.backupRoot = join(process.cwd(), '.runtime', 'backups');
    this.index = [];
  }

  async load() {
    await ensureDirectory(this.backupRoot);
    const state = await readJsonFile(this.indexPath, { backups: [] });
    this.index = Array.isArray(state.backups) ? state.backups : [];
  }

  async save() { await writeJsonFile(this.indexPath, { backups: this.index }); }

  list() { return this.index; }

  async create({ name, sourceDirectory, include = [] }) {
    const id = randomUUID();
    const target = join(this.backupRoot, id);
    await mkdir(target, { recursive: true });
    const files = await listFiles(sourceDirectory);
    const manifestFiles = [];
    for (const file of files) {
      const rel = relative(sourceDirectory, file);
      if (include.length && !include.some(prefix => rel === prefix || rel.startsWith(`${prefix}/`) || rel.startsWith(`${prefix}\\`))) continue;
      const dest = join(target, 'files', rel);
      await mkdir(dirname(dest), { recursive: true });
      await cp(file, dest);
      const info = await stat(file);
      manifestFiles.push({ path: rel.replaceAll('\\', '/'), size: info.size, sha256: await hashFile(file) });
    }
    const manifest = { id, name: name || basename(sourceDirectory), sourceDirectory, createdAt: nowIso(), files: manifestFiles };
    await writeFile(join(target, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
    this.index.unshift({ id, name: manifest.name, sourceDirectory, createdAt: manifest.createdAt, fileCount: manifestFiles.length, size: manifestFiles.reduce((sum, file) => sum + file.size, 0) });
    await this.save();
    return manifest;
  }

  async verify(id) {
    const target = join(this.backupRoot, id);
    const manifest = JSON.parse(await readFile(join(target, 'manifest.json'), 'utf8'));
    const results = [];
    for (const file of manifest.files) {
      const path = join(target, 'files', file.path);
      const ok = await fileExists(path) && await hashFile(path) === file.sha256;
      results.push({ path: file.path, ok });
    }
    return { id, ok: results.every(item => item.ok), files: results };
  }

  async restore(id, targetDirectory) {
    const target = join(this.backupRoot, id);
    const verification = await this.verify(id);
    if (!verification.ok) throw new Error('Backup verification failed');
    await mkdir(targetDirectory, { recursive: true });
    await cp(join(target, 'files'), targetDirectory, { recursive: true });
    return { id, restoredTo: targetDirectory, fileCount: verification.files.length };
  }

  async remove(id) {
    this.index = this.index.filter(item => item.id !== id);
    await rm(join(this.backupRoot, id), { recursive: true, force: true });
    await this.save();
    return this.list();
  }
}
