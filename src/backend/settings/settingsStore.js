import { join } from 'node:path';
import { readJsonFile, writeJsonFile } from '../storage/projectPaths.js';
import { SETTINGS_STATE_FILE } from '../../shared/constants.js';
import { optionalNumber } from '../../shared/validation.js';

const DEFAULT_SETTINGS = Object.freeze({
  account: { tokenRefreshLeadMinutes: 30, skinModel: 'steve', showSkinInTitle: true, validationHistoryLimit: 20 },
  runtime: { globalJavaPath: '', perVersionJavaPath: {}, minMemoryMb: 1024, maxMemoryMb: 4096, jvmArguments: '', runtimePolicy: 'auto' },
  launch: { versionIsolation: true, instanceIsolation: true, preLaunchCommand: '', postLaunchCommand: '', keepLauncherVisible: true, offlineMode: false, gameArguments: '', previewImagePolicy: 'instance' },
  window: { width: 1280, height: 720, fullscreen: false, unlockFps: false, disableVsync: false, gpuPreference: 'system', behaviorAfterLaunch: 'keep' },
  appearance: { theme: 'light', accentColor: '#48BDFB', language: 'zh-CN', style: 'current', layout: 'standard', backgroundKind: 'gradient', backgroundImage: '', motionLevel: 'standard' },
  network: { mirror: 'official', proxyMode: 'system', proxyUrl: '', concurrency: 4, verifySha1: true, offlineCache: true, p2pEnabled: false, p2pSpeedLimitKbps: 0 },
  content: { defaultSource: 'modrinth', autoForge: false, autoFabric: false, autoOptifine: false, conflictStrategy: 'warn', modpackExportFormat: 'mrpack', updateCheck: true },
  backup: { cycle: 'off', retentionCount: 10, include: ['worlds', 'options', 'config', 'mods', 'screenshots', 'resourcepacks', 'shaderpacks'], cleanup: true },
  environment: { global: {}, custom: {}, priority: ['instance', 'custom', 'global', 'system'] },
  servers: { directConnect: true, syncFavorites: false, builtInServer: false, builtInServerMemoryMb: 2048, authServerUrl: '', clientToken: '' },
  debug: { enabled: false, performanceLogs: false, showLaunchCommand: false, logLevel: 'info', crashAnalysis: true },
  updates: { channel: 'stable', checkFrequency: 'daily', quickLaunchShortcut: '', globalActions: ['launch-last-instance'], autoCheck: true }
});

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function deepMerge(base, override) {
  if (!override || typeof override !== 'object' || Array.isArray(override)) return clone(base);
  const result = clone(base);
  for (const [key, value] of Object.entries(override)) {
    if (Object.hasOwn(result, key) && result[key] && typeof result[key] === 'object' && !Array.isArray(result[key]) && value && typeof value === 'object' && !Array.isArray(value)) result[key] = deepMerge(result[key], value);
    else if (Object.hasOwn(result, key)) result[key] = value;
  }
  return result;
}

function pickOption(value, options, fallback) {
  return options.includes(value) ? value : fallback;
}

function normalizeGroup(group, values) {
  const next = { ...values };
  if (group === 'appearance') {
    next.theme = pickOption(next.theme, ['light', 'dark', 'system'], 'light');
    next.style = pickOption(next.style, ['current', 'legacy'], 'current');
    next.layout = pickOption(next.layout, ['compact', 'standard', 'wide'], 'standard');
    next.backgroundKind = pickOption(next.backgroundKind, ['solid', 'gradient', 'image'], 'gradient');
    next.motionLevel = pickOption(next.motionLevel, ['full', 'standard', 'reduced'], 'standard');
    next.language = pickOption(next.language, ['zh-CN', 'en-US'], 'zh-CN');
    if (next.backgroundKind !== 'image') next.backgroundImage = '';
  }
  if (group === 'runtime') {
    next.minMemoryMb = optionalNumber(next.minMemoryMb, 1024, { min: 256, max: 131072 });
    next.maxMemoryMb = Math.max(next.minMemoryMb, optionalNumber(next.maxMemoryMb, 4096, { min: 512, max: 131072 }));
    if (!next.perVersionJavaPath || typeof next.perVersionJavaPath !== 'object' || Array.isArray(next.perVersionJavaPath)) next.perVersionJavaPath = {};
  }
  if (group === 'network') next.concurrency = optionalNumber(next.concurrency, 4, { min: 1, max: 16 });
  if (group === 'backup') next.retentionCount = optionalNumber(next.retentionCount, 10, { min: 1, max: 100 });
  if (group === 'window') {
    next.width = optionalNumber(next.width, 1280, { min: 320, max: 16384 });
    next.height = optionalNumber(next.height, 720, { min: 240, max: 16384 });
  }
  return next;
}

export class SettingsStore {
  constructor() {
    this.path = join(process.cwd(), '.runtime', SETTINGS_STATE_FILE);
    this.settings = clone(DEFAULT_SETTINGS);
  }

  async load() {
    const stored = await readJsonFile(this.path, {});
    this.settings = deepMerge(DEFAULT_SETTINGS, stored);
  }

  snapshot() {
    return clone(this.settings);
  }

  async update(group, values) {
    if (!Object.hasOwn(this.settings, group)) throw new Error('Unknown settings group');
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Settings values must be an object');
    this.settings[group] = normalizeGroup(group, deepMerge(this.settings[group], values));
    await writeJsonFile(this.path, this.settings);
    return this.snapshot();
  }

  async replaceAll(next) {
    this.settings = deepMerge(DEFAULT_SETTINGS, next);
    for (const group of Object.keys(this.settings)) this.settings[group] = normalizeGroup(group, this.settings[group]);
    await writeJsonFile(this.path, this.settings);
    return this.snapshot();
  }

  effectiveRuntimeForVersion(versionId) {
    const runtime = this.settings.runtime;
    return {
      javaPath: runtime.perVersionJavaPath[versionId] || runtime.globalJavaPath,
      minMemoryMb: runtime.minMemoryMb,
      maxMemoryMb: runtime.maxMemoryMb,
      jvmArguments: runtime.jvmArguments,
      runtimePolicy: runtime.runtimePolicy
    };
  }

  interfaceProfile() {
    const appearance = this.settings.appearance;
    return {
      theme: appearance.theme,
      accentColor: appearance.accentColor,
      style: appearance.style,
      layout: appearance.layout,
      backgroundKind: appearance.backgroundKind,
      backgroundImage: appearance.backgroundImage,
      motionLevel: appearance.motionLevel
    };
  }
}
