import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BackupService } from '../src/backend/backup/backupService.js';

test('backup service creates, verifies, restores, and removes backups', async () => {
  const previous = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), 'npl-backup-'));
  process.chdir(dir);
  try {
    const source = join(dir, 'source');
    await mkdir(join(source, 'worlds'), { recursive: true });
    await writeFile(join(source, 'worlds', 'level.dat'), 'world');
    const service = new BackupService();
    await service.load();
    const manifest = await service.create({ name: 'World Backup', sourceDirectory: source, include: ['worlds'] });
    assert.equal(manifest.files.length, 1);
    assert.equal((await service.verify(manifest.id)).ok, true);
    const target = join(dir, 'restore');
    await service.restore(manifest.id, target);
    assert.equal(await readFile(join(target, 'worlds', 'level.dat'), 'utf8'), 'world');
    assert.equal((await service.remove(manifest.id)).length, 0);
  } finally {
    process.chdir(previous);
    await rm(dir, { recursive: true, force: true });
  }
});
