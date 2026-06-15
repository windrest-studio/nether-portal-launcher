export function requireString(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${fieldName} must be a non-empty string`);
  }
  return value.trim();
}

export function requireObject(value, fieldName) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${fieldName} must be an object`);
  }
  return value;
}

export function optionalString(value, fallback = '') {
  return typeof value === 'string' ? value.trim() : fallback;
}

export function toSafeFileSegment(value) {
  return requireString(value, 'file segment').replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function isSha1(value) {
  return typeof value === 'string' && /^[a-f0-9]{40}$/i.test(value);
}

export function nowIso() {
  return new Date().toISOString();
}

export function parseJsonBody(raw, maxBytes = 262144) {
  if (Buffer.byteLength(raw ?? '', 'utf8') > maxBytes) {
    throw new Error('Request body is too large');
  }
  if (!raw || raw.trim() === '') return {};
  return JSON.parse(raw);
}
