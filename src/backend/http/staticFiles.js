import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webmanifest', 'application/manifest+json'],
  ['.json', 'application/json; charset=utf-8']
]);

export async function serveStatic(req, res, publicRoot, csp) {
  const url = new URL(req.url, 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';
  const requested = resolve(publicRoot, `.${pathname}`);
  if (!requested.startsWith(publicRoot)) {
    res.writeHead(403); res.end('Forbidden'); return true;
  }
  try {
    await access(requested);
    const info = await stat(requested);
    if (!info.isFile()) return false;
    res.writeHead(200, {
      'content-type': TYPES.get(extname(requested)) || 'application/octet-stream',
      'cache-control': pathname === '/index.html' ? 'no-cache' : 'public, max-age=3600',
      'content-security-policy': csp,
      'cross-origin-opener-policy': 'same-origin',
      'cross-origin-embedder-policy': 'require-corp'
    });
    createReadStream(requested).pipe(res);
    return true;
  } catch {
    const fallback = join(publicRoot, 'index.html');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp });
    createReadStream(fallback).pipe(res);
    return true;
  }
}
