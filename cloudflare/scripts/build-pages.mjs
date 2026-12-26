import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'dist');
await mkdir(out, { recursive: true });
await copyFile(resolve(root, 'public/index.html'), resolve(out, 'index.html'));
await writeFile(resolve(out, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  X-Frame-Options: DENY',
  ''
].join('\n'));
await writeFile(resolve(out, '_worker.js'), `const WORKER_ORIGIN = 'https://npl-preview.cragrest.workers.dev';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const origin = env.NPL_WORKER_ORIGIN || WORKER_ORIGIN;
      const target = new URL(url.pathname + url.search, origin);
      const headers = new Headers(request.headers);
      headers.delete('host');
      const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
      return fetch(new Request(target.toString(), {
        method: request.method,
        headers,
        body: hasBody ? request.body : undefined,
        redirect: 'manual'
      }));
    }
    return env.ASSETS.fetch(request);
  }
};
`);
console.log('Built cloudflare/dist');
