import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { InstanceStore } from '../src/backend/instances/instanceStore.js';

test('instance store creates, updates, duplicates, and removes instances', async () => {
  const previous = process.cwd();
  const dir = await mkdtemp(join(tmpdir(), 'npl-instances-'));
  process.chdir(dir);
  try {
    const store = new InstanceStore();
    await store.load();
    let state = await store.create({ name: 'Survival', versionId: '1.21.6' });
    assert.equal(state.instances.length, 1);
    const id = state.selectedInstanceId;
    state = await store.update(id, { loader: 'fabric' });
    assert.equal(state.instances[0].loader, 'fabric');
    state = await store.duplicate(id, 'Survival Copy');
    assert.equal(state.instances.length, 2);
    state = await store.remove(id, false);
    assert.equal(state.instances.length, 1);
  } finally {
    process.chdir(previous);
    await rm(dir, { recursive: true, force: true });
  }
});
