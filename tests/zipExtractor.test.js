import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { extractZipEntries } from '../src/backend/minecraft/zipExtractor.js';

function createTinyZip(name, content) {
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

test('zip extractor handles deflated local entries', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'npl-zip-'));
  const file = join(dir, 'native.zip');
  await writeFile(file, createTinyZip('libtest.so', 'native'));
  const out = await extractZipEntries(file, join(dir, 'out'), name => name.endsWith('.so'));
  assert.equal(out.length, 1);
  assert.equal(await readFile(out[0], 'utf8'), 'native');
  await rm(dir, { recursive: true, force: true });
});
