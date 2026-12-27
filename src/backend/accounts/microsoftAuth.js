import { randomUUID } from 'node:crypto';
import { requireString, nowIso } from '../../shared/validation.js';
import { resolveMicrosoftSkin } from './skinTexture.js';

// 旧版 Live Connect 设备码。Minecraft 官方启动器用的公开压缩客户端编号，无需自建 Azure 应用。
const LIVE_CLIENT_ID = '00000000402b5328';
const LIVE_SCOPE = 'service::user.auth.xboxlive.com::MBI_SSL';
const LIVE_DEVICE_CODE_URL = 'https://login.live.com/oauth20_connect.srf';
const LIVE_TOKEN_URL = 'https://login.live.com/oauth20_token.srf';

const XSTS_ERRORS = {
  2148916233: '该 Microsoft 账号尚未创建 Xbox 个人资料，请先前往 xbox.com 完成设置。',
  2148916235: 'Xbox Live 在该账号所在地区不可用。',
  2148916236: '该账号需要完成 Xbox 成人验证后才能在启动器中登录。',
  2148916237: '该账号需要完成 Xbox 成人验证后才能在启动器中登录。',
  2148916238: '该账号是受家庭管理的儿童账号，需要家长批准。'
};

function isLiveClientId(clientId) {
  return !clientId.includes('-');
}

/** 优先使用配置里的 Azure 应用 ID；留空时回退到官方启动器的公开设备码流程。 */
export function resolveMicrosoftFlow(config, clientIdOverride = '') {
  const accounts = config?.accounts || {};
  const configured = typeof accounts.microsoftClientId === 'string' ? accounts.microsoftClientId.trim() : '';
  const override = typeof clientIdOverride === 'string' ? clientIdOverride.trim() : '';
  const clientId = override || configured || LIVE_CLIENT_ID;
  if (isLiveClientId(clientId)) {
    return {
      kind: 'live',
      clientId,
      scope: LIVE_SCOPE,
      deviceCodeUrl: LIVE_DEVICE_CODE_URL,
      tokenUrl: LIVE_TOKEN_URL,
      useDPrefix: false
    };
  }
  const tenant = accounts.microsoftTenant || 'consumers';
  return {
    kind: 'entra',
    clientId,
    scope: accounts.microsoftScope || 'XboxLive.signin offline_access',
    tenant,
    deviceCodeUrl: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/devicecode`,
    tokenUrl: `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
    useDPrefix: true
  };
}

function relayCandidates(relayConfig) {
  if (!relayConfig) return [];
  const list = Array.isArray(relayConfig)
    ? relayConfig
    : Array.isArray(relayConfig.relays)
      ? relayConfig.relays
      : [relayConfig];
  const seen = new Set();
  const candidates = [];
  for (const item of list) {
    const url = typeof item?.url === 'string' ? item.url.trim() : '';
    if (!url || seen.has(url)) continue;
    seen.add(url);
    candidates.push({ ...item, url });
  }
  return candidates;
}

function relayConfigFor(config) {
  return config?.minecraftRelays || config?.minecraftRelay || null;
}

function buildRelayRequest(relay, url, options = {}) {
  const target = new URL(url);
  const base = String(relay.url || '').trim();
  if (!base) throw new Error('认证中继地址未配置');
  const endpoint = new URL('api/minecraft-services', base.endsWith('/') ? base : `${base}/`);
  const headers = new Headers(options.headers || {});
  headers.set('x-npl-target-path', `${target.pathname}${target.search}`);
  if (relay.secret) headers.set('x-npl-relay-key', relay.secret);
  if (!headers.has('accept')) headers.set('accept', 'application/json');
  const method = (options.method || 'GET').toUpperCase();
  return {
    endpoint: endpoint.toString(),
    init: {
      method,
      headers,
      body: method === 'GET' || method === 'HEAD' ? undefined : options.body
    }
  };
}

function isBlockedResponse(text, contentType) {
  return /The request is blocked|Service unavailable/i.test(text)
    || (/<html/i.test(text) && !contentType.includes('json'));
}

function blockedUpstreamError(status) {
  const error = new Error('Minecraft 服务认证失败：当前在线认证节点被 Microsoft 边缘防护拦截，请稍后重试或改用本地启动器登录。');
  error.status = status;
  error.blocked = true;
  return error;
}

function parseResponseText(response, text, contentType, context) {
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
  if (!response.ok) {
    if (isBlockedResponse(text, contentType)) throw blockedUpstreamError(response.status);
    const rawMessage = typeof json.message === 'string' && json.message.length <= 400 ? json.message : '';
    const reason = json.error_description || json.errorMessage || json.error || rawMessage || response.statusText;
    const error = new Error(`${context}: ${reason}`);
    error.status = response.status;
    error.payload = json;
    throw error;
  }
  return json;
}

async function requestRelayedJson(relays, url, options, context) {
  let blockedStatus = 0;
  let sawTimeout = false;
  let relayFailure = null;
  let networkFailure = null;
  for (const relay of relays) {
    let response;
    try {
      const relayed = buildRelayRequest(relay, url, options);
      response = await fetch(relayed.endpoint, { ...relayed.init, signal: AbortSignal.timeout(12000) });
    } catch (error) {
      if (error?.name === 'TimeoutError') sawTimeout = true;
      else networkFailure = error;
      continue;
    }
    const text = await response.text();
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok && isBlockedResponse(text, contentType)) {
      blockedStatus = response.status;
      continue;
    }
    if (!response.ok && [502, 503, 504].includes(response.status)) {
      let data = null;
      try { data = JSON.parse(text); } catch {}
      relayFailure = data?.error || `中继返回 HTTP ${response.status}`;
      continue;
    }
    return parseResponseText(response, text, contentType, context);
  }
  if (blockedStatus) throw blockedUpstreamError(blockedStatus);
  if (relayFailure) throw new Error(`${context}: ${relayFailure}`);
  if (sawTimeout) throw new Error('认证服务响应超时，请稍后重试');
  if (networkFailure) throw new Error('无法连接认证服务，请检查网络后重试');
  throw new Error('无法连接认证服务，请检查网络后重试');
}

async function requestJson(url, options, context, relay = null) {
  const target = new URL(url);
  const relays = relayCandidates(relay);
  const useRelay = relays.length > 0 && target.origin === 'https://api.minecraftservices.com';
  if (useRelay) return requestRelayedJson(relays, url, options, context);
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw new Error('认证服务响应超时，请稍后重试');
    throw new Error('无法连接认证服务，请检查网络后重试');
  }
  const text = await response.text();
  return parseResponseText(response, text, response.headers.get('content-type') || '', context);
}

function describeXstsError(error) {
  const code = Number(error?.payload?.XErr);
  if (XSTS_ERRORS[code]) return XSTS_ERRORS[code];
  if (code) return `Xbox 授权失败（错误码 ${code}）`;
  return error.message || 'Xbox 授权失败';
}

export async function requestMicrosoftDeviceCode(config) {
  const flow = resolveMicrosoftFlow(config);
  const params = new URLSearchParams({ client_id: flow.clientId, scope: flow.scope });
  if (flow.kind === 'live') params.set('response_type', 'device_code');
  const json = await requestJson(flow.deviceCodeUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: params.toString()
  }, 'Microsoft 设备码请求失败');
  return { ...json, flow: flow.kind };
}

export async function pollMicrosoftDeviceCode(config, deviceCode) {
  const flow = resolveMicrosoftFlow(config);
  const params = new URLSearchParams({
    grant_type: flow.kind === 'live' ? 'device_code' : 'urn:ietf:params:oauth:grant-type:device_code',
    client_id: flow.clientId,
    device_code: requireString(deviceCode, 'device code')
  });
  let response;
  try {
    response = await fetch(flow.tokenUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: params.toString(),
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw new Error('Microsoft 服务响应超时，请稍后重试');
    throw new Error('无法连接 Microsoft 服务，请检查网络');
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (json.error === 'authorization_pending') return { pending: true, error: json.error };
    if (json.error === 'slow_down') return { pending: true, error: json.error, interval: Number(json.interval) || undefined };
    if (json.error === 'expired_token') throw new Error('设备代码已过期，请重新获取。');
    if (json.error === 'authorization_declined') throw new Error('已在浏览器中取消 Microsoft 授权。');
    if (json.error === 'bad_verification_code') throw new Error('设备代码无效，请重新获取。');
    throw new Error(json.error_description || json.error || 'Microsoft 令牌请求失败');
  }
  const minecraftAccount = await convertMicrosoftTokenToMinecraftAccount(json, {
    useDPrefix: flow.useDPrefix,
    flow: flow.kind,
    clientId: flow.clientId,
    relay: relayConfigFor(config)
  });
  return { pending: false, account: minecraftAccount };
}

export async function convertMicrosoftTokenToMinecraftAccount(msaToken, options = {}) {
  const useDPrefix = options.useDPrefix !== false;
  const relay = options.relay || null;
  const msaAccessToken = requireString(msaToken?.access_token, 'Microsoft access token');
  const rpsTicket = useDPrefix ? `d=${msaAccessToken}` : msaAccessToken;
  const xbox = await requestJson('https://user.auth.xboxlive.com/user/authenticate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: rpsTicket },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT'
    })
  }, 'Xbox Live 认证失败');
  const userHash = xbox.DisplayClaims?.xui?.[0]?.uhs;
  if (!userHash) throw new Error('Xbox Live 响应中缺少用户哈希');

  let xsts;
  try {
    xsts = await requestJson('https://xsts.auth.xboxlive.com/xsts/authorize', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        Properties: { SandboxId: 'RETAIL', UserTokens: [xbox.Token] },
        RelyingParty: 'rp://api.minecraftservices.com/',
        TokenType: 'JWT'
      })
    }, 'XSTS 授权失败');
  } catch (error) {
    throw new Error(describeXstsError(error));
  }
  if (!xsts?.Token) throw new Error('XSTS 响应中缺少授权令牌');

  const minecraft = await requestJson('https://api.minecraftservices.com/authentication/login_with_xbox', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ identityToken: `XBL3.0 x=${userHash};${xsts.Token}` })
  }, 'Minecraft 服务认证失败', relay);
  const minecraftToken = requireString(minecraft.access_token, 'Minecraft access token');

  let entitlements;
  try {
    entitlements = await requestJson('https://api.minecraftservices.com/entitlements/mcstore', {
      headers: { authorization: `Bearer ${minecraftToken}` }
    }, 'Minecraft 游戏所有权检查失败', relay);
  } catch (error) {
    if (error.blocked) throw error;
    throw new Error('无法确认该账号是否拥有 Minecraft Java Edition，请稍后重试。');
  }
  const hasGame = Array.isArray(entitlements.items) && entitlements.items.length > 0;
  if (!hasGame) throw new Error('该 Microsoft 账号没有 Minecraft Java Edition 的所有权。');

  let profile;
  try {
    profile = await requestJson('https://api.minecraftservices.com/minecraft/profile', {
      headers: { authorization: `Bearer ${minecraftToken}` }
    }, 'Minecraft 档案请求失败', relay);
  } catch (error) {
    if (error.status === 404) throw new Error('该 Microsoft 账号还没有 Minecraft Java Edition 档案，请先在官方启动器中创建角色名称。');
    throw error;
  }
  const name = requireString(profile.name, '玩家名称');
  const uuid = requireString(profile.id, '玩家 UUID');
  const texture = await resolveMicrosoftSkin(profile);
  const expiresIn = Number(msaToken.expires_in) > 0 ? Number(msaToken.expires_in) : 3600;
  const account = {
    id: randomUUID(),
    type: 'microsoft',
    name,
    uuid,
    accessToken: minecraftToken,
    refreshToken: msaToken.refresh_token || '',
    loginMethodLabel: '微软账号',
    profile,
    entitlements,
    skin: texture.skin || null,
    model: texture.model,
    expiresAt: new Date(Date.now() + Math.max(60, expiresIn - 60) * 1000).toISOString(),
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
  if (options.flow) account.msaFlow = options.flow;
  if (options.clientId) account.oauthClientId = options.clientId;
  return account;
}

export async function refreshMicrosoftAccount(config, account) {
  if (!account.refreshToken) throw new Error('该微软账号没有可用的刷新令牌，请重新登录');
  const flow = resolveMicrosoftFlow(config, account.oauthClientId);
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: flow.clientId,
    refresh_token: account.refreshToken,
    scope: flow.scope
  });
  let response;
  try {
    response = await fetch(flow.tokenUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
      body: params.toString(),
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    if (error?.name === 'TimeoutError') throw new Error('Microsoft 服务响应超时，请稍后重试');
    throw new Error('无法连接 Microsoft 服务，请检查网络');
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (json.error === 'invalid_grant' || json.error === 'expired_token') throw new Error('Microsoft 登录已过期，请重新登录。');
    throw new Error(json.error_description || json.error || '刷新 Microsoft 登录失败');
  }
  const fresh = await convertMicrosoftTokenToMinecraftAccount(json, {
    useDPrefix: flow.useDPrefix,
    flow: flow.kind,
    clientId: flow.clientId,
    relay: relayConfigFor(config)
  });
  return {
    ...fresh,
    id: account.id,
    createdAt: account.createdAt || fresh.createdAt,
    updatedAt: nowIso()
  };
}