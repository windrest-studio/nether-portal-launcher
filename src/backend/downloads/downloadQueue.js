import { createHash } from 'node:crypto';
import { createWriteStream, createReadStream } from 'node:fs';
import { stat, rename, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { ensureDirectory, fileExists } from '../storage/projectPaths.js';

async function sha1File(path) {
  const hash = createHash('sha1');
  await pipeline(createReadStream(path), hash);
  return hash.digest('hex');
}

function publicJob(job) {
  const receivedBytes = Number(job.receivedBytes || 0);
  const totalBytes = Number(job.totalBytes || job.size || 0);
  return {
    id: job.id,
    type: job.type,
    name: job.name,
    path: job.path,
    status: job.status,
    receivedBytes,
    totalBytes,
    progress: totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : job.status === 'complete' ? 100 : 0,
    speedBytesPerSecond: Math.round(Number(job.speedBytesPerSecond || 0)),
    error: job.error || '',
    createdAt: job.createdAt,
    updatedAt: job.updatedAt
  };
}

export class DownloadQueue {
  constructor(config) {
    this.config = config;
    this.jobs = new Map();
    this.active = 0;
    this.waiting = [];
  }

  list() {
    return [...this.jobs.values()].map(publicJob);
  }

  async enqueueMany(items) {
    const ids = [];
    for (const item of items) ids.push(this.enqueue(item));
    return ids;
  }

  enqueue(item) {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const controller = new AbortController();
    const job = {
      id,
      ...item,
      controller,
      status: 'queued',
      receivedBytes: 0,
      totalBytes: item.size || 0,
      speedBytesPerSecond: 0,
      error: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.jobs.set(id, job);
    this.waiting.push(job);
    this.drain();
    return id;
  }

  cancel(id) {
    const job = this.jobs.get(id);
    if (!job) throw new Error('Download job not found');
    if (job.status === 'complete' || job.status === 'failed' || job.status === 'cancelled') return publicJob(job);
    job.status = 'cancelled';
    job.error = 'Cancelled';
    job.updatedAt = new Date().toISOString();
    this.waiting = this.waiting.filter(item => item.id !== id);
    if (job.controller) job.controller.abort();
    return publicJob(job);
  }

  async waitFor(ids) {
    const selected = ids.map(id => this.jobs.get(id)).filter(Boolean);
    await Promise.all(selected.map(job => job.promise).filter(Boolean));
    return selected;
  }

  drain() {
    const limit = Math.max(1, Number(this.config.network.downloadConcurrency || 4));
    while (this.active < limit && this.waiting.length > 0) {
      const job = this.waiting.shift();
      if (job.status === 'cancelled') continue;
      this.active += 1;
      job.promise = this.runJob(job).finally(() => { this.active -= 1; this.drain(); });
    }
  }

  async runJob(job) {
    let writer = null;
    try {
      await ensureDirectory(dirname(job.path));
      if (job.status === 'cancelled') return;
      if (job.sha1 && await fileExists(job.path)) {
        const existingHash = await sha1File(job.path);
        if (existingHash.toLowerCase() === job.sha1.toLowerCase()) {
          Object.assign(job, { status: 'complete', receivedBytes: job.size || 0, updatedAt: new Date().toISOString(), speedBytesPerSecond: 0 });
          return;
        }
      }
      const temp = `${job.path}.download`;
      let start = 0;
      if (await fileExists(temp)) {
        const info = await stat(temp);
        start = info.size;
        job.receivedBytes = start;
      }
      job.status = 'downloading';
      const headers = { 'user-agent': this.config.network.userAgent };
      if (start > 0) headers.range = `bytes=${start}-`;
      const response = await fetch(job.url, { headers, signal: job.controller.signal });
      if (!response.ok && response.status !== 206) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      const length = Number(response.headers.get('content-length') || 0);
      job.totalBytes = job.size || (start + length);
      writer = createWriteStream(temp, { flags: start > 0 && response.status === 206 ? 'a' : 'w' });
      const startedAt = Date.now();
      for await (const chunk of response.body) {
        if (job.status === 'cancelled') throw new Error('Cancelled');
        job.receivedBytes += chunk.length;
        if (!writer.write(chunk)) await new Promise(resolve => writer.once('drain', resolve));
        const elapsed = Math.max(1, (Date.now() - startedAt) / 1000);
        job.speedBytesPerSecond = Math.max(0, (job.receivedBytes - start) / elapsed);
        job.updatedAt = new Date().toISOString();
      }
      await new Promise((resolve, reject) => writer.end(error => error ? reject(error) : resolve()));
      writer = null;
      if (job.status === 'cancelled') return;
      if (job.sha1) {
        const actual = await sha1File(temp);
        if (actual.toLowerCase() !== job.sha1.toLowerCase()) {
          await unlink(temp).catch(error => console.warn('temp file cleanup failed', error.message));
          throw new Error(`SHA1 mismatch for ${job.name}`);
        }
      }
      await rename(temp, job.path);
      job.status = 'complete';
      job.speedBytesPerSecond = 0;
      job.updatedAt = new Date().toISOString();
    } catch (error) {
      if (writer) writer.destroy();
      if (error.name === 'AbortError' || error.message === 'Cancelled' || job.status === 'cancelled') {
        job.status = 'cancelled';
        job.error = 'Cancelled';
      } else {
        job.status = 'failed';
        job.error = error.message;
      }
      job.speedBytesPerSecond = 0;
      job.updatedAt = new Date().toISOString();
    }
  }
}
