import test from 'node:test';
import assert from 'node:assert/strict';
import {
  requestMicrosoftDeviceCode,
  pollMicrosoftDeviceCode,
  refreshMicrosoftAccount,
  resolveMicrosoftFlow
} from '../src/backend/accounts/microsoftAuth.js';
import {
  normalizeYggdrasilRoot,
  discoverYggdrasil,
  authenticateYggdrasil,
  validateYggdrasil,
  refreshYggdrasil
} from '../src/backend/accounts/yggdrasilAuth.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('skin')]);

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
}

function baseConfig(overrides = {}) {
  return {
    accounts: {
      microsoftClientId: '',
      microsoftTenant: 'consumers',
      microsoftScope: 'XboxLive.signin offline_access',
      ...overrides
    }
  };
}

function installFetch(routes) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, init, body: init.body ? String(init.body) : '' });
    for (const [pattern, handler] of routes) {
      if (pattern instanceof RegExp ? pattern.test(url) : url === pattern) {
        return typeof handler === 'function' ? handler(url, init) : handler;
      }
    }
    throw new Error(`unexpected fetch: ${url}`);
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function microsoftTokenRoutes(profileName = 'Steve') {
  return [
    ['https://user.auth.xboxlive.com/user/authenticate', () => jsonResponse({ Token: 'xbox-token', DisplayClaims: { xui: [{ uhs: 'user-hash' }] } })],
    ['https://xsts.auth.xboxlive.com/xsts/authorize', () => jsonResponse({ Token: 'xsts-token' })],
    ['https://api.minecraftservices.com/authentication/login_with_xbox', () => jsonResponse({ access_token: 'mc-token' })],
    ['https://api.minecraftservices.com/entitlements/mcstore', () => jsonResponse({ items: [{ name: 'game_minecraft' }] })],
    ['https://api.minecraftservices.com/minecraft/profile', () => jsonResponse({
      id: '11111111-2222-3333-4444-555555555555',
      name: profileName,
      skins: [{ state: 'ACTIVE', url: 'https://textures.minecraft.net/texture/skin.png', variant: 'SLIM' }]
    })],
    ['https://textures.minecraft.net/texture/skin.png', () => new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } })]
  ];
}

test('microsoft login defaults to the public Live Connect device flow', async () => {
  const flow = resolveMicrosoftFlow(baseConfig());
  assert.equal(flow.kind, 'live');
  assert.equal(flow.clientId, '00000000402b5328');
  assert.equal(flow.useDPrefix, false);

  const routes = [
    ['https://login.live.com/oauth20_connect.srf', () => jsonResponse({ user_code: 'ABCD-EFGH', device_code: 'device-1', verification_uri: 'https://www.microsoft.com/link', interval: 5, expires_in: 900 })],
    ['https://login.live.com/oauth20_token.srf', () => jsonResponse({ access_token: 'EwD-msa-ticket', refresh_token: 'refresh-1', expires_in: 3600 })],
    ...microsoftTokenRoutes('Steve')
  ];
  const stub = installFetch(routes);
  try {
    const code = await requestMicrosoftDeviceCode(baseConfig());
    assert.equal(code.user_code, 'ABCD-EFGH');
    assert.equal(code.flow, 'live');
    const deviceCall = stub.calls.find(call => call.url === 'https://login.live.com/oauth20_connect.srf');
    const deviceParams = new URLSearchParams(deviceCall.body);
    assert.equal(deviceParams.get('client_id'), '00000000402b5328');
    assert.equal(deviceParams.get('scope'), 'service::user.auth.xboxlive.com::MBI_SSL');
    assert.equal(deviceParams.get('response_type'), 'device_code');

    const result = await pollMicrosoftDeviceCode(baseConfig(), 'device-1');
    assert.equal(result.pending, false);
    const account = result.account;
    assert.equal(account.type, 'microsoft');
    assert.equal(account.name, 'Steve');
    assert.equal(account.uuid, '11111111-2222-3333-4444-555555555555');
    assert.equal(account.accessToken, 'mc-token');
    assert.equal(account.refreshToken, 'refresh-1');
    assert.equal(account.model, 'alex');
    assert.equal(account.skin, `data:image/png;base64,${PNG.toString('base64')}`);
    assert.equal(account.msaFlow, 'live');
    assert.equal(account.oauthClientId, '00000000402b5328');
    assert.ok(Date.parse(account.expiresAt) > Date.now());

    const tokenCall = stub.calls.find(call => call.url === 'https://login.live.com/oauth20_token.srf');
    const tokenParams = new URLSearchParams(tokenCall.body);
    assert.equal(tokenParams.get('grant_type'), 'device_code');
    assert.equal(tokenParams.get('client_id'), '00000000402b5328');

    const xboxCall = stub.calls.find(call => call.url === 'https://user.auth.xboxlive.com/user/authenticate');
    const xboxBody = JSON.parse(xboxCall.body);
    assert.equal(xboxBody.Properties.RpsTicket, 'EwD-msa-ticket');
  } finally {
    stub.restore();
  }
});

test('microsoft custom Azure client id uses consumers v2 endpoints with d= prefix', async () => {
  const config = baseConfig({ microsoftClientId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' });
  assert.equal(resolveMicrosoftFlow(config).kind, 'entra');
  const routes = [
    ['https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode', () => jsonResponse({ user_code: 'WXYZ', device_code: 'device-2', verification_uri: 'https://microsoft.com/devicelogin' })],
    ['https://login.microsoftonline.com/consumers/oauth2/v2.0/token', () => jsonResponse({ access_token: 'v2-token', refresh_token: 'refresh-2', expires_in: 3600 })],
    ...microsoftTokenRoutes('Alex')
  ];
  const stub = installFetch(routes);
  try {
    await requestMicrosoftDeviceCode(config);
    const result = await pollMicrosoftDeviceCode(config, 'device-2');
    assert.equal(result.account.name, 'Alex');
    assert.equal(result.account.msaFlow, 'entra');
    assert.equal(result.account.oauthClientId, 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
    const xboxCall = stub.calls.find(call => call.url === 'https://user.auth.xboxlive.com/user/authenticate');
    assert.equal(JSON.parse(xboxCall.body).Properties.RpsTicket, 'd=v2-token');
    const tokenCall = stub.calls.find(call => call.url === 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token');
    assert.equal(new URLSearchParams(tokenCall.body).get('grant_type'), 'urn:ietf:params:oauth:grant-type:device_code');
  } finally {
    stub.restore();
  }
});

test('microsoft poll reports pending and maps child account XSTS failures', async () => {
  const pendingStub = installFetch([
    ['https://login.live.com/oauth20_token.srf', () => jsonResponse({ error: 'authorization_pending' }, 400)]
  ]);
  try {
    const pending = await pollMicrosoftDeviceCode(baseConfig(), 'device-1');
    assert.equal(pending.pending, true);
    assert.equal(pending.error, 'authorization_pending');
  } finally {
    pendingStub.restore();
  }

  const childStub = installFetch([
    ['https://login.live.com/oauth20_token.srf', () => jsonResponse({ access_token: 'ticket', refresh_token: 'r' })],
    ['https://user.auth.xboxlive.com/user/authenticate', () => jsonResponse({ Token: 'xbox', DisplayClaims: { xui: [{ uhs: 'uhs' }] } })],
    ['https://xsts.auth.xboxlive.com/xsts/authorize', () => jsonResponse({ XErr: 2148916238 }, 401)]
  ]);
  try {
    await assert.rejects(() => pollMicrosoftDeviceCode(baseConfig(), 'device-1'), /家长批准/);
  } finally {
    childStub.restore();
  }
});

test('microsoft refresh keeps the account id and uses the original flow', async () => {
  const routes = [
    ['https://login.live.com/oauth20_token.srf', () => jsonResponse({ access_token: 'EwD-new', refresh_token: 'refresh-new', expires_in: 3600 })],
    ...microsoftTokenRoutes('Renamed')
  ];
  const stub = installFetch(routes);
  try {
    const refreshed = await refreshMicrosoftAccount(baseConfig(), {
      id: 'keep-me',
      type: 'microsoft',
      uuid: '11111111-2222-3333-4444-555555555555',
      refreshToken: 'old-refresh',
      oauthClientId: '00000000402b5328',
      createdAt: '2026-01-01T00:00:00.000Z'
    });
    assert.equal(refreshed.id, 'keep-me');
    assert.equal(refreshed.name, 'Renamed');
    assert.equal(refreshed.createdAt, '2026-01-01T00:00:00.000Z');
    assert.equal(refreshed.refreshToken, 'refresh-new');
    const tokenCall = stub.calls.find(call => call.url === 'https://login.live.com/oauth20_token.srf');
    const params = new URLSearchParams(tokenCall.body);
    assert.equal(params.get('grant_type'), 'refresh_token');
    assert.equal(params.get('refresh_token'), 'old-refresh');
    assert.equal(params.get('scope'), 'service::user.auth.xboxlive.com::MBI_SSL');
  } finally {
    stub.restore();
  }
});

test('yggdrasil root normalizes and auth uses the authserver prefix with skin syncing', async () => {
  assert.equal(normalizeYggdrasilRoot('https://littleskin.cn/api/yggdrasil/'), 'https://littleskin.cn/api/yggdrasil');
  assert.equal(normalizeYggdrasilRoot('https://littleskin.cn/api/yggdrasil/authserver/'), 'https://littleskin.cn/api/yggdrasil');

  const textures = Buffer.from(JSON.stringify({
    textures: { SKIN: { url: 'https://littleskin.cn/textures/skin.png', metadata: { model: 'slim' } } }
  })).toString('base64');
  const routes = [
    ['https://littleskin.cn/api/yggdrasil', () => jsonResponse({ meta: { serverName: 'LittleSkin' }, skinDomains: ['littleskin.cn'] })],
    ['https://littleskin.cn/api/yggdrasil/authserver/authenticate', () => jsonResponse({
      accessToken: 'ygg-token',
      clientToken: 'client-token',
      selectedProfile: { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', name: 'Player' },
      user: { id: 'user-1', properties: [] }
    })],
    ['https://littleskin.cn/api/yggdrasil/sessionserver/session/minecraft/profile/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', () => jsonResponse({ id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', properties: [{ name: 'textures', value: textures }] })],
    ['https://littleskin.cn/textures/skin.png', () => new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } })]
  ];
  const stub = installFetch(routes);
  try {
    const meta = await discoverYggdrasil('https://littleskin.cn/api/yggdrasil/authserver/');
    assert.equal(meta.serverName, 'LittleSkin');
    assert.equal(meta.serverUrl, 'https://littleskin.cn/api/yggdrasil');

    const account = await authenticateYggdrasil({
      serverName: '',
      serverUrl: 'https://littleskin.cn/api/yggdrasil',
      username: 'user@example.com',
      password: 'secret'
    });
    assert.equal(account.type, 'yggdrasil');
    assert.equal(account.uuid, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(account.name, 'Player');
    assert.equal(account.accessToken, 'ygg-token');
    assert.equal(account.loginMethodLabel, 'LittleSkin');
    assert.equal(account.authServerUrl, 'https://littleskin.cn/api/yggdrasil');
    assert.equal(account.model, 'alex');
    assert.ok(account.skin.startsWith('data:image/png;base64,'));
    const authCall = stub.calls.find(call => call.url.endsWith('/authserver/authenticate'));
    assert.equal(JSON.parse(authCall.body).username, 'user@example.com');
  } finally {
    stub.restore();
  }
});

test('yggdrasil errors are readable and validate/refresh hit authserver endpoints', async () => {
  const errorStub = installFetch([
    ['https://auth.example.com/api/yggdrasil/authserver/authenticate', () => jsonResponse({ error: 'ForbiddenOperationException', errorMessage: 'Invalid credentials. Invalid username or password.' }, 403)]
  ]);
  try {
    await assert.rejects(
      () => authenticateYggdrasil({ serverName: 'Example', serverUrl: 'https://auth.example.com/api/yggdrasil', username: 'a', password: 'b' }),
      /用户名或密码不正确/
    );
  } finally {
    errorStub.restore();
  }

  const account = {
    id: 'id-1',
    type: 'yggdrasil',
    uuid: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    name: 'Old',
    accessToken: 'old-token',
    refreshToken: 'client-token',
    authServerUrl: 'https://auth.example.com/api/yggdrasil',
    selectedProfile: { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', name: 'Old' }
  };
  const stub = installFetch([
    ['https://auth.example.com/api/yggdrasil/authserver/validate', () => new Response(null, { status: 204 })],
    ['https://auth.example.com/api/yggdrasil/authserver/refresh', () => jsonResponse({
      accessToken: 'new-token',
      clientToken: 'client-token',
      selectedProfile: { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', name: 'NewName' }
    })]
  ]);
  try {
    assert.equal(await validateYggdrasil(account), true);
    const refreshed = await refreshYggdrasil(account);
    assert.equal(refreshed.accessToken, 'new-token');
    assert.equal(refreshed.name, 'NewName');
    assert.equal(refreshed.id, 'id-1');
  } finally {
    stub.restore();
  }
});
test('microsoft relay falls back to the next relay when an upstream edge blocks one', async () => {
  const config = {
    ...baseConfig(),
    minecraftRelays: [
      { url: 'https://relay-a.example', secret: 'relay-key' },
      { url: 'https://relay-b.example', secret: 'relay-key' }
    ]
  };
  const relayPath = (init) => new Headers(init.headers).get('x-npl-target-path');
  const routes = [
    ['https://login.live.com/oauth20_token.srf', () => jsonResponse({ access_token: 'EwD-ticket', refresh_token: 'refresh', expires_in: 3600 })],
    ['https://user.auth.xboxlive.com/user/authenticate', () => jsonResponse({ Token: 'xbox-token', DisplayClaims: { xui: [{ uhs: 'user-hash' }] } })],
    ['https://xsts.auth.xboxlive.com/xsts/authorize', () => jsonResponse({ Token: 'xsts-token' })],
    ['https://relay-a.example/api/minecraft-services', () => new Response('<!DOCTYPE html><html><title>Service unavailable</title><h2>The request is blocked.</h2></html>', { status: 403, headers: { 'content-type': 'text/html' } })],
    ['https://relay-b.example/api/minecraft-services', (url, init) => {
      if (relayPath(init) === '/authentication/login_with_xbox') return jsonResponse({ access_token: 'mc-token' });
      if (relayPath(init) === '/entitlements/mcstore') return jsonResponse({ items: [{ name: 'game_minecraft' }] });
      if (relayPath(init) === '/minecraft/profile') return jsonResponse({
        id: '11111111-2222-3333-4444-555555555555',
        name: 'RelayUser',
        skins: [{ state: 'ACTIVE', url: 'https://textures.minecraft.net/texture/skin.png', variant: 'SLIM' }]
      });
      return jsonResponse({ error: 'bad target' }, 400);
    }],
    ['https://textures.minecraft.net/texture/skin.png', () => new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } })]
  ];
  const stub = installFetch(routes);
  try {
    const result = await pollMicrosoftDeviceCode(config, 'device-1');
    assert.equal(result.pending, false);
    assert.equal(result.account.name, 'RelayUser');
    assert.equal(result.account.accessToken, 'mc-token');
    const relayCalls = stub.calls.filter(call => call.url.includes('relay-'));
    assert.ok(relayCalls.some(call => call.url.startsWith('https://relay-a.example') && call.url.includes('/api/minecraft-services')));
    assert.ok(relayCalls.some(call => call.url.startsWith('https://relay-b.example') && call.url.includes('/api/minecraft-services')));
    const fallbackCall = relayCalls.find(call => call.url.startsWith('https://relay-b.example') && new Headers(call.init.headers).get('x-npl-target-path') === '/authentication/login_with_xbox');
    assert.equal(new Headers(fallbackCall.init.headers).get('x-npl-relay-key'), 'relay-key');
    assert.equal(new Headers(fallbackCall.init.headers).get('accept'), 'application/json');
  } finally {
    stub.restore();
  }
});

test('microsoft relay reports a blocked error when every relay is blocked', async () => {
  const config = {
    ...baseConfig(),
    minecraftRelay: { url: 'https://relay-a.example', secret: 'relay-key' }
  };
  const routes = [
    ['https://login.live.com/oauth20_token.srf', () => jsonResponse({ access_token: 'EwD-ticket', refresh_token: 'refresh', expires_in: 3600 })],
    ['https://user.auth.xboxlive.com/user/authenticate', () => jsonResponse({ Token: 'xbox-token', DisplayClaims: { xui: [{ uhs: 'user-hash' }] } })],
    ['https://xsts.auth.xboxlive.com/xsts/authorize', () => jsonResponse({ Token: 'xsts-token' })],
    ['https://relay-a.example/api/minecraft-services', () => new Response('<html><body>The request is blocked.</body></html>', { status: 403, headers: { 'content-type': 'text/html' } })]
  ];
  const stub = installFetch(routes);
  try {
    await assert.rejects(() => pollMicrosoftDeviceCode(config, 'device-1'), (error) => {
      assert.equal(error.blocked, true);
      assert.match(error.message, /边缘防护拦截/);
      return true;
    });
  } finally {
    stub.restore();
  }
});
