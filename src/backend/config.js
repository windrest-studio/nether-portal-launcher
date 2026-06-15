import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PROJECT_NAME, PROJECT_VERSION } from '../shared/constants.js';

function deepMerge(base, override) {
  if (Array.isArray(base) || Array.isArray(override)) return override ?? base;
  if (base && typeof base === 'object' && override && typeof override === 'object') {
    const result = { ...base };
    for (const [key, value] of Object.entries(override)) result[key] = deepMerge(base[key], value);
    return result;
  }
  return override === undefined ? base : override;
}

export async function loadConfig() {
  const defaultPath = resolve('config/npl.default.json');
  const localPath = resolve('config/npl.local.json');
  const defaults = JSON.parse(await readFile(defaultPath, 'utf8'));
  let local = {};
  try {
    local = JSON.parse(await readFile(localPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const merged = deepMerge(defaults, local);
  merged.app.name = PROJECT_NAME;
  merged.app.version = PROJECT_VERSION;
  return merged;
}

export function redactConfig(config) {
  const safe = JSON.parse(JSON.stringify(config));
  safe.accounts.vaultPassphraseEnv = safe.accounts.vaultPassphraseEnv || '';
  safe.content.curseForgeApiKeyEnv = safe.content.curseForgeApiKeyEnv || '';
  return safe;
}
