import { createServer } from 'node:http';
import { handleRelay } from './relay-core.mjs';

const port = Number(process.env.PORT || 8789);
const host = process.env.HOST || '0.0.0.0';

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const chunks = [];
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      for await (const chunk of req) chunks.push(chunk);
    }
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers.set(name, value);
    }
    const request = new Request(url, {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks)
    });
    const response = await handleRelay(request, { RELAY_KEY: process.env.RELAY_KEY || '' });
    res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: error?.message || 'Relay failed' }));
  }
});

server.listen(port, host, () => {
  console.log(`Minecraft 认证中继已启动：http://127.0.0.1:${port}`);
});
