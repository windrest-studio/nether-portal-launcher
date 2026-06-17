import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml; charset=utf-8'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8']
]);

function securityHeaders(csp) {
  return {
    'content-security-policy': csp,
    'cross-origin-opener-policy': 'same-origin',
    'cross-origin-embedder-policy': 'require-corp',
    'origin-agent-cluster': '?1',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer'
  };
}

export async function serveStatic(req, res, publicRoot, csp) {
  const url = new URL(req.url, 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const requested = resolve(publicRoot, `.${pathname}`);
  if (!requested.startsWith(publicRoot)) {
    res.writeHead(403, securityHeaders(csp));
    res.end('Forbidden');
    return true;
  }
  try {
    await access(requested);
    const info = await stat(requested);
    if (!info.isFile()) return false;
    const immutable = /\.(?:js|css|svg|png|jpg|jpeg|webp|ico)$/.test(pathname);
    res.writeHead(200, {
      'content-type': TYPES.get(extname(requested)) || 'application/octet-stream',
      'cache-control': pathname === '/index.html' ? 'no-cache' : immutable ? 'public, max-age=86400' : 'public, max-age=3600',
      ...securityHeaders(csp)
    });
    createReadStream(requested).pipe(res);
    return true;
  } catch {
    const fallback = join(publicRoot, 'index.html');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', ...securityHeaders(csp) });
    createReadStream(fallback).pipe(res);
    return true;
  }
}
