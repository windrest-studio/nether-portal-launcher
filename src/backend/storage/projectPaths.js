import { mkdir, readFile, writeFile, access, rename, rm } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

export function getProjectRoot() {
  return resolve(process.cwd());
}

export function resolveProjectPath(...parts) {
  const root = getProjectRoot();
  const full = resolve(root, ...parts);
  if (!full.startsWith(root)) throw new Error('Path escapes project root');
  return full;
}

export async function ensureDirectory(path) {
  await mkdir(path, { recursive: true });
  return path;
}

export async function readJsonFile(path, fallback) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error && error.code === 'ENOENT') return fallback;
    throw error;
  }
}

export async function writeJsonFile(path, data) {
  await ensureDirectory(dirname(path));
  const temp = `${path}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, JSON.stringify(data, null, 2), 'utf8');
  await rename(temp, path);
}

export async function fileExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

export async function removePath(path) {
  await rm(path, { recursive: true, force: true });
}

export async function streamToFile(stream, path) {
  await ensureDirectory(dirname(path));
  await pipeline(stream, createWriteStream(path));
}

export function joinPath(...parts) {
  return join(...parts);
}
