import { join } from 'node:path';
import { readJsonFile, writeJsonFile } from '../storage/projectPaths.js';
import { SETTINGS_STATE_FILE } from '../../shared/constants.js';

const DEFAULT_SETTINGS = Object.freeze({
  account: { tokenRefreshLeadMinutes: 30, skinModel: 'steve' },
  runtime: { globalJavaPath: '', perVersionJavaPath: {}, minMemoryMb: 1024, maxMemoryMb: 4096, jvmArguments: '' },
  launch: { versionIsolation: true, instanceIsolation: true, preLaunchCommand: '', postLaunchCommand: '', keepLauncherVisible: true, offlineMode: false },
  window: { width: 1280, height: 720, fullscreen: false, unlockFps: false, disableVsync: false, gpuPreference: 'system' },
  appearance: { theme: 'light', accentColor: '#48BDFB', language: 'zh-CN', layout: 'standard', backgroundKind: 'gradient', backgroundImage: '' },
  network: { mirror: 'official', proxyMode: 'system', proxyUrl: '', concurrency: 4, verifySha1: true, offlineCache: true },
  content: { defaultSource: 'modrinth', autoForge: false, autoFabric: false, autoOptifine: false, conflictStrategy: 'warn', modpackExportFormat: 'mrpack' },
  backup: { cycle: 'off', retentionCount: 10, include: ['worlds', 'options', 'config', 'mods', 'screenshots', 'resourcepacks', 'shaderpacks'] },
  environment: { global: {}, custom: {} },
  servers: { directConnect: true, syncFavorites: false, builtInServer: false, builtInServerMemoryMb: 2048, authServerUrl: '' },
  debug: { enabled: false, performanceLogs: false, showLaunchCommand: false, logLevel: 'info' },
  updates: { channel: 'stable', checkFrequency: 'daily', quickLaunchShortcut: '', globalActions: ['launch-last-instance'] }
});

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function mergeSettings(base, override) {
  if (!override || typeof override !== 'object' || Array.isArray(override)) return clone(base);
  const result = clone(base);
  for (const [group, values] of Object.entries(override)) {
    if (values && typeof values === 'object' && !Array.isArray(values) && result[group]) result[group] = { ...result[group], ...values };
  }
  return result;
}

export class SettingsStore {
  constructor() {
    this.path = join(process.cwd(), '.runtime', SETTINGS_STATE_FILE);
    this.settings = clone(DEFAULT_SETTINGS);
  }

  async load() {
    const stored = await readJsonFile(this.path, {});
    this.settings = mergeSettings(DEFAULT_SETTINGS, stored);
  }

  snapshot() {
    return clone(this.settings);
  }

  async update(group, values) {
    if (!Object.hasOwn(this.settings, group)) throw new Error('Unknown settings group');
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Settings values must be an object');
    this.settings[group] = { ...this.settings[group], ...values };
    await writeJsonFile(this.path, this.settings);
    return this.snapshot();
  }

  async replaceAll(next) {
    this.settings = mergeSettings(DEFAULT_SETTINGS, next);
    await writeJsonFile(this.path, this.settings);
    return this.snapshot();
  }

  effectiveRuntimeForVersion(versionId) {
    const runtime = this.settings.runtime;
    return {
      javaPath: runtime.perVersionJavaPath[versionId] || runtime.globalJavaPath,
      minMemoryMb: runtime.minMemoryMb,
      maxMemoryMb: runtime.maxMemoryMb,
      jvmArguments: runtime.jvmArguments
    };
  }
}
