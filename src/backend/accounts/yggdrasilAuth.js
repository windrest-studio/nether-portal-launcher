import { randomUUID } from 'node:crypto';
import { requireObject, requireString, nowIso } from '../../shared/validation.js';

async function readJsonResponse(response, context) {
  const text = await response.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
  if (!response.ok) {
    const reason = json.errorMessage || json.error || json.message || response.statusText;
    throw new Error(`${context}: ${reason}`);
  }
  return json;
}

export async function authenticateYggdrasil({ serverName, serverUrl, username, password, clientToken = randomUUID() }) {
  const base = requireString(serverUrl, 'authentication server URL').replace(/\/$/, '');
  const body = {
    agent: { name: 'Minecraft', version: 1 },
    username: requireString(username, 'username'),
    password: requireString(password, 'password'),
    clientToken,
    requestUser: true
  };
  const response = await fetch(`${base}/authenticate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = await readJsonResponse(response, 'Yggdrasil authentication failed');
  const selected = requireObject(json.selectedProfile, 'selected profile');
  return {
    id: randomUUID(),
    type: 'yggdrasil',
    name: selected.name,
    uuid: selected.id,
    accessToken: requireString(json.accessToken, 'access token'),
    refreshToken: json.clientToken || clientToken,
    loginMethodLabel: requireString(serverName, 'authentication server name'),
    authServerUrl: base,
    selectedProfile: selected,
    user: json.user || null,
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}

export async function validateYggdrasil(account) {
  const response = await fetch(`${account.authServerUrl}/validate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accessToken: account.accessToken, clientToken: account.refreshToken })
  });
  return response.status === 204;
}

export async function refreshYggdrasil(account) {
  const response = await fetch(`${account.authServerUrl}/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ accessToken: account.accessToken, clientToken: account.refreshToken, requestUser: true })
  });
  const json = await readJsonResponse(response, 'Yggdrasil refresh failed');
  return {
    ...account,
    accessToken: json.accessToken,
    refreshToken: json.clientToken || account.refreshToken,
    selectedProfile: json.selectedProfile || account.selectedProfile,
    updatedAt: nowIso()
  };
}
