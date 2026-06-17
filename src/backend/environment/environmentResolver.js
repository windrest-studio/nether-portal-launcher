const SECRET_PATTERN = /(token|secret|password|credential|key)/i;

function sanitizeEnvironment(env) {
  const output = {};
  for (const [key, value] of Object.entries(env || {})) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) throw new Error(`Invalid environment variable name: ${key}`);
    output[key] = String(value);
  }
  return output;
}

export function resolveEnvironment({ global = {}, instance = {}, custom = {}, includeSystem = true } = {}) {
  return {
    ...(includeSystem ? process.env : {}),
    ...sanitizeEnvironment(global),
    ...sanitizeEnvironment(instance),
    ...sanitizeEnvironment(custom)
  };
}

export function previewEnvironment(env) {
  const sorted = Object.entries(env).sort(([a], [b]) => a.localeCompare(b));
  return sorted.map(([key, value]) => ({ key, value: SECRET_PATTERN.test(key) ? '••••••••' : String(value) }));
}

export function diffEnvironment(base, effective) {
  const changes = [];
  for (const [key, value] of Object.entries(effective)) {
    if (base[key] !== value) changes.push({ key, before: base[key] ?? '', after: SECRET_PATTERN.test(key) ? '••••••••' : value });
  }
  return changes.sort((a, b) => a.key.localeCompare(b.key));
}
