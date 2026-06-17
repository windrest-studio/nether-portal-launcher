import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { readZipTextEntries, parseModrinthManifest, createModpackInstallPlan } from '../src/backend/content/modpackService.js';
import { inspectModConflicts, summarizeModHealth } from '../src/backend/minecraft/modConflictService.js';

function tinyZip(name, content) {
  const filename = Buffer.from(name);
  const data = deflateRawSync(Buffer.from(content));
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(Buffer.byteLength(content), 22);
  local.writeUInt16LE(filename.length, 26);
  return Buffer.concat([local, filename, data]);
}

test('modpack manifest reader creates install plan', () => {
  const manifest = JSON.stringify({ formatVersion: 1, name: 'Pack', dependencies: { minecraft: '1.21.6' }, files: [{ path: 'mods/a.jar', hashes: { sha1: 'a'.repeat(40) }, downloads: ['https://cdn.test/a.jar'], fileSize: 42 }] });
  const entries = readZipTextEntries(tinyZip('modrinth.index.json', manifest), ['modrinth.index.json']);
  const parsed = parseModrinthManifest(entries.get('modrinth.index.json'));
  const plan = createModpackInstallPlan(parsed, '/game');
  assert.equal(plan[0].path.replaceAll('\\\\', '/'), '/game/mods/a.jar');
});

test('mod conflict inspector reports dependencies and loader mismatch', () => {
  const mods = [
    { id: 'a', name: 'A', loader: 'forge', dependencies: { b: '*' }, conflicts: [], enabled: true },
    { id: 'c', name: 'C', loader: 'fabric', dependencies: {}, conflicts: ['a'], enabled: true }
  ];
  const conflicts = inspectModConflicts(mods, 'fabric');
  assert.equal(conflicts.length, 3);
  assert.equal(summarizeModHealth(mods, 'fabric').status, 'attention');
});
