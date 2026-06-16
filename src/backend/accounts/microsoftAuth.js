import { randomUUID } from 'node:crypto';
import { requireString, nowIso } from '../../shared/validation.js';

async function fetchJson(url, options, context) {
  const response = await fetch(url, options);
  const text = await response.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch { json = { message: text }; }
  if (!response.ok) {
    const reason = json.error_description || json.errorMessage || json.error || json.message || response.statusText;
    throw new Error(`${context}: ${reason}`);
  }
  return json;
}

export async function requestMicrosoftDeviceCode(config) {
  const clientId = requireString(config.accounts.microsoftClientId, 'Microsoft client id');
  const tenant = config.accounts.microsoftTenant || 'consumers';
  const params = new URLSearchParams({ client_id: clientId, scope: config.accounts.microsoftScope || 'XboxLive.signin offline_access' });
  return fetchJson(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/devicecode`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: params
  }, 'Microsoft device code request failed');
}

export async function pollMicrosoftDeviceCode(config, deviceCode) {
  const clientId = requireString(config.accounts.microsoftClientId, 'Microsoft client id');
  const tenant = config.accounts.microsoftTenant || 'consumers';
  const params = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    client_id: clientId,
    device_code: requireString(deviceCode, 'device code')
  });
  const response = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: params
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (json.error === 'authorization_pending' || json.error === 'slow_down') return { pending: true, error: json.error };
    throw new Error(json.error_description || json.error || 'Microsoft token request failed');
  }
  const minecraftAccount = await convertMicrosoftTokenToMinecraftAccount(json);
  return { pending: false, account: minecraftAccount };
}

export async function convertMicrosoftTokenToMinecraftAccount(msaToken) {
  const xbox = await fetchJson('https://user.auth.xboxlive.com/user/authenticate', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: `d=${msaToken.access_token}` },
      RelyingParty: 'http://auth.xboxlive.com',
      TokenType: 'JWT'
    })
  }, 'Xbox Live authentication failed');
  const userHash = xbox.DisplayClaims?.xui?.[0]?.uhs;
  if (!userHash) throw new Error('Xbox Live response does not contain a user hash');
  const xsts = await fetchJson('https://xsts.auth.xboxlive.com/xsts/authorize', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      Properties: { SandboxId: 'RETAIL', UserTokens: [xbox.Token] },
      RelyingParty: 'rp://api.minecraftservices.com/',
      TokenType: 'JWT'
    })
  }, 'XSTS authorization failed');
  const minecraft = await fetchJson('https://api.minecraftservices.com/authentication/login_with_xbox', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ identityToken: `XBL3.0 x=${userHash};${xsts.Token}` })
  }, 'Minecraft Services authentication failed');
  const entitlements = await fetchJson('https://api.minecraftservices.com/entitlements/mcstore', {
    headers: { authorization: `Bearer ${minecraft.access_token}` }
  }, 'Minecraft entitlements check failed');
  const profile = await fetchJson('https://api.minecraftservices.com/minecraft/profile', {
    headers: { authorization: `Bearer ${minecraft.access_token}` }
  }, 'Minecraft profile request failed');
  const hasGame = Array.isArray(entitlements.items) && entitlements.items.length > 0;
  if (!hasGame) throw new Error('The Microsoft account does not include a Minecraft Java Edition entitlement');
  return {
    id: randomUUID(),
    type: 'microsoft',
    name: profile.name,
    uuid: profile.id,
    accessToken: minecraft.access_token,
    refreshToken: msaToken.refresh_token || '',
    loginMethodLabel: '微软账号',
    profile,
    entitlements,
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}
