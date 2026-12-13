import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { parseJsonBody } from '../../shared/validation.js';
import { serveStatic } from './staticFiles.js';

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk.toString('utf8');
  return parseJsonBody(raw);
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
      sendJson(res, 500, { error: error.message });
    }
  }

  listen() {
    const server = createServer((req, res) => this.handle(req, res));
    return new Promise(resolve => {
      server.listen(this.config.app.port, this.config.app.host, () => resolve(server));
    });
  }
}
