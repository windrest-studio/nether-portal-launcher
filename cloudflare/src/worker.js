import { randomUUID } from 'node:crypto';
import { DurableObject } from 'cloudflare:workers';
import { PAGE_HTML } from './page.js';
import { requestMicrosoftDeviceCode, pollMicrosoftDeviceCode } from '../../src/backend/accounts/microsoftAuth.js';
import { authenticateYggdrasil, discoverYggdrasil } from '../../src/backend/accounts/yggdrasilAuth.js';
import { createOfflineAccount } from '../../src/backend/accounts/offlineAccount.js';

const APP_NAME = 'Nether Portal Launcher';
const APP_VERSION = '0.12.3';
const COOKIE_NAME = 'npl_sid';
const config = {
  app: { name: APP_NAME, version: APP_VERSION },
  accounts: { microsoftClientId: '', microsoftTenant: 'consumers', microsoftScope: 'XboxLive.signin offline_access' }
};

function splitRelayUrls(value) {
  if (typeof value !== 'string') return [];
  return value.split(/[\s,]+/).map(part => part.trim()).filter(Boolean);
}

function runtimeConfig(env) {
  const relaySecret = typeof env?.MINECRAFT_RELAY_SECRET === 'string' ? env.MINECRAFT_RELAY_SECRET : '';
  const urls = [...new Set([
    ...splitRelayUrls(env?.MINECRAFT_RELAY_URL),
    ...splitRelayUrls(env?.MINECRAFT_RELAY_FALLBACK_URL),
    ...splitRelayUrls(env?.MINECRAFT_RELAY_EXTRA_URLS)
  ])];
  const relays = urls.map(url => ({ url, secret: relaySecret }));
  return { ...config, minecraftRelay: relays[0] || null, minecraftRelays: relays };
}

async function probeRelay(relay) {
  try {
    const relayBase = String(relay.url).replace(/\/+$/, '');
    const response = await fetch(`${relayBase}/api/minecraft-services`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-npl-relay-key': relay.secret || '',
        'x-npl-target-path': '/authentication/login_with_xbox'
      },
      body: JSON.stringify({ identityToken: 'XBL3.0 x=0;health-check' }),
      signal: AbortSignal.timeout(12000)
    });
    const text = await response.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    const invalidKey = Boolean(data && /invalid relay key|not configured/i.test(String(data.error || '')));
    return {
      configured: true,
      reachable: response.status !== 502 && response.status !== 503 && response.status !== 504 && Boolean(data) && !invalidKey,
      status: response.status,
      upstream: data?.error || data?.path || '',
      json: Boolean(data)
    };
  } catch (error) {
    return { configured: true, reachable: false, error: error?.message || 'relay unreachable' };
  }
}

function readSid(request) {
  const headerSid = request.headers.get('x-npl-session') || '';
  if (/^[a-f0-9-]{36}$/i.test(headerSid)) return { sid: headerSid, fresh: false };
  const cookie = request.headers.get('cookie') || '';
  for (const part of cookie.split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name !== COOKIE_NAME) continue;
    const sid = value.join('=');
    if (/^[a-f0-9-]{36}$/i.test(sid)) return { sid, fresh: false };
  }
  return { sid: randomUUID(), fresh: true };
}

function json(data, status, sid, fresh) {
  const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
  if (fresh) headers['set-cookie'] = `${COOKIE_NAME}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`;
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}

function publicAccount(account) {
  const copy = { ...account };
  delete copy.accessToken;
  delete copy.refreshToken;
  delete copy.oauthClientId;
  delete copy.entitlements;
  delete copy.profile;
  delete copy.user;
  delete copy.selectedProfile;
  copy.skin = copy.skin || null;
  copy.model = copy.model === 'alex' ? 'alex' : 'steve';
  copy.tokenStatus = copy.type === 'offline' ? 'missing' : 'stored';
  if (copy.expiresAt && Date.parse(copy.expiresAt) <= Date.now()) copy.tokenStatus = 'expired';
  return copy;
}

function listPublic(state) {
  return { selectedAccountId: state.selectedAccountId || '', accounts: state.accounts.map(publicAccount) };
}

export class AccountsObject extends DurableObject {
  async getState() {
    const stored = await this.ctx.storage.get('state');
    if (!stored || typeof stored !== 'object') return { accounts: [], selectedAccountId: '' };
    return { accounts: Array.isArray(stored.accounts) ? stored.accounts : [], selectedAccountId: stored.selectedAccountId || '' };
  }

  async setState(state) {
    await this.ctx.storage.put('state', state);
    return state;
  }
}

function roomFor(env, sid) {
  return env.ACCOUNTS.get(env.ACCOUNTS.idFromName(sid));
}

async function loadState(env, sid) {
  return roomFor(env, sid).getState();
}

async function saveState(env, sid, state) {
  await roomFor(env, sid).setState(state);
  return state;
}

async function handleApi(request, env, sid, apiConfig = config) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? {} : await request.json().catch(() => ({}));
  const state = await loadState(env, sid);

  if (path === '/api/health' && method === 'GET') {
    const health = { ok: true, name: APP_NAME, version: APP_VERSION, time: new Date().toISOString() };
    if (url.searchParams.get('probe') !== 'relay') return health;
    const relayList = Array.isArray(apiConfig.minecraftRelays) && apiConfig.minecraftRelays.length
      ? apiConfig.minecraftRelays
      : (apiConfig.minecraftRelay?.url ? [apiConfig.minecraftRelay] : []);
    if (!relayList.length) return { ...health, relay: { configured: false } };
    const results = await Promise.all(relayList.map(probeRelay));
    const activeIndex = results.findIndex(item => item.reachable);
    return {
      ...health,
      relay: activeIndex >= 0 ? results[activeIndex] : results[0],
      active: activeIndex >= 0 ? activeIndex : 0,
      relays: results
    };
  }

  if (path === '/api/accounts' && method === 'GET') {
    return listPublic(state);
  }

  if (path === '/api/accounts' && method === 'POST') {
    if (body.action === 'offline') {
      const account = publicAccount(createOfflineAccount(String(body.name || ''), null, body.model || 'steve'));
      state.accounts = state.accounts.filter(item => !(item.type === 'offline' && item.uuid === account.uuid));
      state.accounts.push(account);
      state.selectedAccountId = account.id;
      await saveState(env, sid, state);
      return listPublic(state);
    }
    if (body.action === 'select') {
      if (!state.accounts.some(item => item.id === body.id)) throw new Error('账号不存在');
      state.selectedAccountId = body.id;
      await saveState(env, sid, state);
      return listPublic(state);
    }
    if (body.action === 'remove') {
      if (!state.accounts.some(item => item.id === body.id)) throw new Error('账号不存在');
      state.accounts = state.accounts.filter(item => item.id !== body.id);
      if (state.selectedAccountId === body.id) state.selectedAccountId = state.accounts[0]?.id || '';
      await saveState(env, sid, state);
      return listPublic(state);
    }
    if (body.action === 'refresh') {
      throw new Error('在线预览不保存刷新令牌，无法刷新登录状态；如令牌过期请重新登录。');
    }
    throw new Error('不支持的操作');
  }

  if (path === '/api/accounts/microsoft/device' && method === 'POST') {
    return requestMicrosoftDeviceCode(apiConfig);
  }

  if (path === '/api/accounts/microsoft/poll' && method === 'POST') {
    const result = await pollMicrosoftDeviceCode(apiConfig, body.deviceCode);
    if (result.pending) return result;
    const account = publicAccount(result.account);
    state.accounts = state.accounts.filter(item => !(item.type === 'microsoft' && item.uuid === account.uuid));
    state.accounts.push(account);
    state.selectedAccountId = account.id;
    await saveState(env, sid, state);
    return listPublic(state);
  }

  if (path === '/api/accounts/yggdrasil/meta' && method === 'POST') {
    return discoverYggdrasil(body.serverUrl);
  }

  if (path === '/api/accounts/yggdrasil' && method === 'POST') {
    const account = publicAccount(await authenticateYggdrasil(body));
    state.accounts = state.accounts.filter(item => !(item.type === 'yggdrasil' && item.uuid === account.uuid && item.authServerUrl === account.authServerUrl));
    state.accounts.push(account);
    state.selectedAccountId = account.id;
    await saveState(env, sid, state);
    return listPublic(state);
  }

  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'access-control-allow-origin': '*',
            'access-control-allow-methods': 'GET, POST, OPTIONS',
            'access-control-allow-headers': 'content-type, x-npl-session',
            'access-control-max-age': '86400'
          }
        });
      }
      const { sid, fresh } = readSid(request);
      try {
        const result = await handleApi(request, env, sid, runtimeConfig(env));
        if (result === null) return json({ error: 'API endpoint not found' }, 404, sid, fresh);
        if (result instanceof Response) {
          if (!fresh) return result;
          const headers = new Headers(result.headers);
          headers.set('set-cookie', `${COOKIE_NAME}=${sid}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`);
          return new Response(result.body, { status: result.status, headers });
        }
        return json(result, 200, sid, fresh);
      } catch (error) {
        return json({ error: error && error.message ? error.message : '请求失败' }, 400, sid, fresh);
      }
    }
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(PAGE_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
    }
    return new Response('Not found', { status: 404 });
  }
};
