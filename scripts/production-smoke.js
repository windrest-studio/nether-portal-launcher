import { start } from '../src/main.js';

const { server, config } = await start();
try {
  const base = `http://${config.app.host}:${config.app.port}`;
  const health = await fetch(`${base}/api/health`).then(r => r.json());
  if (!health.ok) throw new Error('Health check failed');
  const html = await fetch(base).then(r => r.text());
  if (!html.includes('Nether Portal Launcher')) throw new Error('Application shell did not load');
  console.log('Production smoke test completed.');
} finally {
  server.close();
}
