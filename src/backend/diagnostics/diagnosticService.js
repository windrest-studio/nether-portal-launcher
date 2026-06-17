import { statfs, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { detectJava, isJavaCompatible } from '../minecraft/javaRuntime.js';
import { fileExists } from '../storage/projectPaths.js';

async function checkEndpoint(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { method: 'HEAD', signal: controller.signal });
    return { url, ok: response.ok || response.status === 405, status: response.status };
  } catch (error) {
    return { url, ok: false, error: error.message };
  } finally {
    clearTimeout(timer);
  }
}

async function findCrashReports(gameDirectory) {
  const dir = join(gameDirectory, 'crash-reports');
  if (!(await fileExists(dir))) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const reports = [];
  for (const entry of entries.filter(item => item.isFile() && item.name.endsWith('.txt')).slice(-20)) {
    const path = join(dir, entry.name);
    const text = await readFile(path, 'utf8');
    const title = text.match(/Description:\s*(.+)/)?.[1] || 'Crash report';
    const suspected = text.match(/Suspected Mods:\s*\n(.+)/)?.[1] || '';
    reports.push({ file: entry.name, title, suspected });
  }
  return reports.reverse();
}

export class DiagnosticService {
  constructor(config) { this.config = config; }

  async snapshot({ javaPath = '', gameDirectory = '' } = {}) {
    const java = await detectJava(javaPath).catch(error => ({ ok: false, error: error.message }));
    const disk = await statfs(process.cwd()).then(info => ({ availableBytes: Number(info.bavail) * Number(info.bsize), totalBytes: Number(info.blocks) * Number(info.bsize) })).catch(error => ({ error: error.message }));
    const endpoints = await Promise.all([
      this.config.minecraft.versionManifestUrl,
      this.config.content.modrinthApiBaseUrl,
      this.config.content.fabricMetaBaseUrl,
      'https://api.minecraftservices.com/minecraft/profile'
    ].map(url => checkEndpoint(url, 4500)));
    const crashes = await findCrashReports(gameDirectory || join(process.cwd(), this.config.minecraft.gameDirectory));
    return {
      time: new Date().toISOString(),
      java: { ...java, compatibleWithModernMinecraft: isJavaCompatible(java, 17) },
      node: { version: process.version, platform: process.platform, arch: process.arch },
      disk,
      endpoints,
      crashes
    };
  }
}
