import { randomUUID } from 'node:crypto';
import { requireString, nowIso } from '../../shared/validation.js';
import { fetchYggdrasilSkin } from './skinTexture.js';

/** 用户填写的既可以是 Yggdrasil API 根地址，也可以直接粘带有 /authserver 的认证地址。 */
export function normalizeYggdrasilRoot(serverUrl) {
  const raw = requireString(serverUrl, '认证服务器地址');
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('认证服务器地址格式不正确');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('认证服务器地址必须以 http:// 或 https:// 开头');
  if (url.username || url.password) throw new Error('认证服务器地址不能包含用户名或密码');
  let pathname = url.pathname.replace(/\/+$/, '');
  if (/\/authserver$/i.test(pathname)) pathname = pathname.slice(0, -'/authserver'.length);
  return `${url.origin}${pathname}`;
}

function endpoint(root, action) {
  return `${root}/authserver/${action}`;
}

function friendlyMessage(status, json, action) {
  const code = typeof json?.error === 'string' ? json.error : '';
  const raw = json?.errorMessage || json?.message || json?.error || '';
  if (/invalid credentials|invalid username/i.test(raw)) return '用户名或密码不正确，请检查账号与密码';
  if (/invalid token/i.test(raw)) return '登录令牌已失效，请重新登录';
  if (status === 404) return `认证服务器不支持 ${action} 接口（HTTP 404），请检查服务器地址`;
  if (status === 403 && code === 'ForbiddenOperationException') return raw ? raw : '认证服务器拒绝了请求，请检查账号与密码';
  if (raw) return String(raw);
  return `HTTP ${status || '错误'}`;
}

async function requestJson(url, options, action) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw new Error('认证服务器响应超时，请稍后重试');
    throw new Error('无法连接认证服务器，请检查网络与服务器地址');
  }
  const text = await response.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
  if (!response.ok) throw new Error(friendlyMessage(response.status, json, action));
  return { response, json };
}

export async function discoverYggdrasil(serverUrl) {
  const root = normalizeYggdrasilRoot(serverUrl);
  const { json } = await requestJson(root, { headers: { accept: 'application/json' } }, 'metadata');
  const meta = json?.meta || {};
  return {
    serverUrl: root,
    serverName: typeof meta.serverName === 'string' ? meta.serverName : '',
    implementationName: typeof meta.implementationName === 'string' ? meta.implementationName : '',
    skinDomains: Array.isArray(json?.skinDomains) ? json.skinDomains : []
  };
}

export async function authenticateYggdrasil({ serverName, serverUrl, username, password, clientToken = randomUUID() }) {
  const root = normalizeYggdrasilRoot(serverUrl);
  const accountName = requireString(username, '用户名');
  if (typeof password !== 'string' || password.length === 0) throw new Error('请输入密码');

  let label = typeof serverName === 'string' ? serverName.trim() : '';
  if (!label) {
    try {
      const meta = await discoverYggdrasil(root);
      label = meta.serverName;
    } catch {
      label = '';
    }
    if (!label) label = new URL(root).hostname;
  }

  const body = {
    agent: { name: 'Minecraft', version: 1 },
    username: accountName,
    password,
    clientToken,
    requestUser: true
  };
  const { json } = await requestJson(endpoint(root, 'authenticate'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body)
  }, 'authenticate');
  if (!json.selectedProfile || typeof json.selectedProfile !== 'object') {
    throw new Error('该账号在认证服务器上没有可用的角色档案');
  }
  const selected = json.selectedProfile;
  const id = requireString(selected.id, '账号 UUID');
  const texture = await fetchYggdrasilSkin(root, id);
  return {
    id: randomUUID(),
    type: 'yggdrasil',
    name: requireString(selected.name, '玩家名称'),
    uuid: id,
    accessToken: requireString(json.accessToken, '访问令牌'),
    refreshToken: json.clientToken || clientToken,
    loginMethodLabel: label,
    authServerName: label,
    authServerUrl: root,
    selectedProfile: selected,
    user: json.user || null,
    skin: texture.skin || null,
    model: texture.model,
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}

export async function validateYggdrasil(account) {
  const root = normalizeYggdrasilRoot(account.authServerUrl);
  let response;
  try {
    response = await fetch(endpoint(root, 'validate'), {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ accessToken: account.accessToken, clientToken: account.refreshToken }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    return false;
  }
  return response.status === 204;
}

export async function refreshYggdrasil(account) {
  if (!account.accessToken) throw new Error('该外置账号没有保存访问令牌，请重新登录');
  const root = normalizeYggdrasilRoot(account.authServerUrl);
  const { json } = await requestJson(endpoint(root, 'refresh'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ accessToken: account.accessToken, clientToken: account.refreshToken, requestUser: true })
  }, 'refresh');
  const selected = json.selectedProfile || account.selectedProfile || {};
  return {
    ...account,
    name: selected.name || account.name,
    uuid: selected.id || account.uuid,
    accessToken: requireString(json.accessToken, '访问令牌'),
    refreshToken: json.clientToken || account.refreshToken,
    selectedProfile: selected,
    user: json.user || account.user || null,
    updatedAt: nowIso()
  };
}