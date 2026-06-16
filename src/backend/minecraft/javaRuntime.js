import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { delimiter, join } from 'node:path';

function runJavaVersion(executable) {
  return new Promise(resolve => {
    const child = spawn(executable, ['-version'], { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk.toString(); });
    child.on('error', error => resolve({ executable, ok: false, error: error.message }));
    child.on('close', code => {
      const text = stderr.trim();
      const match = text.match(/version\s+"([^"]+)"/i) || text.match(/openjdk\s+([0-9][^\s]+)/i);
      const arch = text.includes('64-Bit') || process.arch.includes('64') ? '64-bit' : 'unknown';
      resolve({ executable, ok: code === 0, version: match?.[1] || 'unknown', vendor: text.split('\n')[1] || 'unknown', arch, raw: text });
    });
  });
}

async function findExecutable(name) {
  const paths = (process.env.PATH || '').split(delimiter);
  for (const base of paths) {
    const candidate = join(base, name);
    try { await access(candidate); return candidate; } catch {}
  }
  return name;
}

export async function detectJava(configuredPath = '') {
  const executable = configuredPath || await findExecutable(process.platform === 'win32' ? 'java.exe' : 'java');
  return runJavaVersion(executable);
}

export function javaMajorVersion(version) {
  if (!version || version === 'unknown') return 0;
  const parts = version.replace(/^1\./, '').split(/[._+\-]/);
  const n = Number(parts[0]);
  return Number.isFinite(n) ? n : 0;
}

export function isJavaCompatible(runtime, requiredMajor = 17) {
  return runtime.ok && javaMajorVersion(runtime.version) >= requiredMajor;
}
