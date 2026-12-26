const ALLOWED_METHODS = Object.freeze({
  '/authentication/login_with_xbox': ['POST'],
  '/entitlements/mcstore': ['GET'],
  '/minecraft/profile': ['GET']
});

const CORS_HEADERS = Object.freeze({
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers': 'content-type, x-npl-relay-key, x-npl-target-path',
  'access-control-max-age': '86400'
});

function jsonError(message, status) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS_HEADERS }
  });
}

export async function handleRelay(request, env = {}) {
  const url = new URL(request.url);
  if (url.pathname !== '/api/minecraft-services') return jsonError('Not found', 404);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS_HEADERS });

  const expectedKey = String(env.RELAY_KEY || env.MINECRAFT_RELAY_SECRET || '').trim();
  const providedKey = String(request.headers.get('x-npl-relay-key') || '').trim();
  if (!expectedKey) return jsonError('Relay key is not configured', 503);
  if (providedKey !== expectedKey) return jsonError('Invalid relay key', 401);

  const targetPath = String(request.headers.get('x-npl-target-path') || '').trim();
  const allowedMethods = ALLOWED_METHODS[targetPath];
  if (!allowedMethods) return jsonError('Target path is not allowed', 403);
  if (!allowedMethods.includes(request.method)) return jsonError('Method is not allowed', 405);

  const headers = new Headers();
  headers.set('accept', 'application/json');
  if (request.method !== 'GET') headers.set('content-type', request.headers.get('content-type') || 'application/json');
  const authorization = request.headers.get('authorization');
  if (authorization) headers.set('authorization', authorization);

  const body = request.method === 'GET' ? undefined : await request.text();
  let upstream;
  try {
    upstream = await fetch(`https://api.minecraftservices.com${targetPath}`, {
      method: request.method,
      headers,
      body,
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    return jsonError(`无法连接 Minecraft 服务：${error?.message || '网络错误'}`, 502);
  }

  const responseHeaders = new Headers(CORS_HEADERS);
  const contentType = upstream.headers.get('content-type');
  if (contentType) responseHeaders.set('content-type', contentType);
  responseHeaders.set('cache-control', 'no-store');
  return new Response(await upstream.arrayBuffer(), { status: upstream.status, headers: responseHeaders });
}
