import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SettingsStore } from '../src/backend/settings/settingsStore.js';

test('settings store merges known groups and rejects unknown groups', async () => {
  const previous = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), 'npl-settings-'));
  process.chdir(dir);
  try {
    const store = new SettingsStore();
    await store.load();
    const updated = await store.update('runtime', { minMemoryMb: 2048 });
    assert.equal(updated.runtime.minMemoryMb, 2048);
    await assert.rejects(() => store.update('unknown', {}));
  } finally {
    process.chdir(previous);
    await rm(dir, { recursive: true, force: true });
  }
});
