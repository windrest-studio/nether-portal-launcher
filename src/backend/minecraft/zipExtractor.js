import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { inflateRawSync } from 'node:zlib';

function readString(buffer, start, length) {
  return buffer.slice(start, start + length).toString('utf8');
}

function ensureSafeEntryName(name) {
  const normalized = normalize(name).replace(/^([/\\])+/, '');
  if (normalized.includes('..')) throw new Error(`Unsafe zip entry: ${name}`);
  return normalized;
}

export async function extractZipEntries(zipFile, targetDirectory, acceptEntry = () => true) {
  const buffer = await readFile(zipFile);
  const extracted = [];
  let offset = 0;
  while (offset < buffer.length - 4) {
    const signature = buffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) break;
    const method = buffer.readUInt16LE(offset + 8);
    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const name = readString(buffer, offset + 30, fileNameLength);
    const dataStart = offset + 30 + fileNameLength + extraLength;
    const dataEnd = dataStart + compressedSize;
    const nextOffset = dataEnd;
    offset = nextOffset;
    if (!name || name.endsWith('/') || !acceptEntry(name)) continue;
    const safeName = ensureSafeEntryName(name);
    const destination = join(targetDirectory, safeName);
    let bytes;
    if (method === 0) bytes = buffer.slice(dataStart, dataEnd);
    else if (method === 8) bytes = inflateRawSync(buffer.slice(dataStart, dataEnd));
    else throw new Error(`Unsupported zip method ${method} for ${name}`);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
    extracted.push(destination);
  }
  return extracted;
}

export function isMinecraftNativeEntry(name) {
  return !name.startsWith('META-INF/') && !name.endsWith('/') && /\.(dll|dylib|so|jnilib)$/i.test(name);
}
