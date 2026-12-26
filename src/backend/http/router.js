import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { parseJsonBody } from '../../shared/validation.js';
import { serveStatic } from './staticFiles.js';

const MAX_BODY_BYTES = 8 * 1024 * 1024;

async function readBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      const error = new Error('请求内容过大（最多 8 MB）');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return parseJsonBody(Buffer.concat(chunks).toString('utf8'));
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(data));
}

export class Router {
  constructor(config) {
    this.config = config;
    this.routes = new Map();
    this.publicRoot = resolve(join(process.cwd(), 'src', 'frontend'));
    this.sharedRoot = resolve(join(process.cwd(), 'src', 'shared'));
  }

  register(method, path, handler) {
    this.routes.set(`${method.toUpperCase()} ${path}`, handler);
  }

  async handle(req, res) {
    try {
      const host = String(req.headers.host || '').split(':')[0];
      if (!this.config.security.allowedHosts.includes(host)) {
        sendJson(res, 403, { error: 'Host is not allowed' });
        return;
      }
      const url = new URL(req.url, `http://${req.headers.host}`);
      const key = `${req.method.toUpperCase()} ${url.pathname}`;
      const handler = this.routes.get(key);
      if (handler) {
        const body = req.method === 'GET' ? {} : await readBody(req);
        const result = await handler({ req, url, body });
        sendJson(res, result?.status || 200, result?.body ?? result ?? {});
        return;
      }
      if (url.pathname.startsWith('/api/')) {
        sendJson(res, 404, { error: 'API endpoint not found' });
        return;
      }
      await serveStatic(req, res, this.publicRoot, this.config.security.contentSecurityPolicy, {
        '/shared': this.sharedRoot
      });
    } catch (error) {
      sendJson(res, error.statusCode || 500, { error: error.message });
    }
  }

  listen() {
    const server = createServer((req, res) => this.handle(req, res));
    return new Promise(resolve => {
      server.listen(this.config.app.port, this.config.app.host, () => resolve(server));
    });
  }
}
