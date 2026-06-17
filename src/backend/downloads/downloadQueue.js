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

export class DownloadQueue {
  constructor(config) {
    this.config = config;
    this.jobs = new Map();
    this.active = 0;
    this.waiting = [];
  }

  list() {
    return [...this.jobs.values()].map(job => ({ ...job, controller: undefined, promise: undefined }));
  }

  async enqueueMany(items) {
    const ids = [];
    for (const item of items) ids.push(this.enqueue(item));
    return ids;
  }

  enqueue(item) {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const job = { id, ...item, status: 'queued', receivedBytes: 0, totalBytes: item.size || 0, error: '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    this.jobs.set(id, job);
    this.waiting.push(job);
    this.drain();
    return id;
  }

  drain() {
    const limit = Math.max(1, Number(this.config.network.downloadConcurrency || 4));
    while (this.active < limit && this.waiting.length > 0) {
      const job = this.waiting.shift();
      this.active += 1;
      job.promise = this.runJob(job).finally(() => { this.active -= 1; this.drain(); });
    }
  }

  async waitFor(ids) {
    const selected = ids.map(id => this.jobs.get(id)).filter(Boolean);
    await Promise.all(selected.map(job => job.promise));
    return selected;
  }

  async runJob(job) {
    try {
      await ensureDirectory(dirname(job.path));
      if (job.sha1 && await fileExists(job.path)) {
        const existingHash = await sha1File(job.path);
        if (existingHash.toLowerCase() === job.sha1.toLowerCase()) {
          Object.assign(job, { status: 'complete', receivedBytes: job.size || 0, updatedAt: new Date().toISOString() });
          return;
        }
      }
      const temp = `${job.path}.download`;
      let start = 0;
      if (await fileExists(temp)) {
        const info = await stat(temp);
        start = info.size;
      }
      job.status = 'downloading';
      const headers = { 'user-agent': this.config.network.userAgent };
      if (start > 0) headers.range = `bytes=${start}-`;
      const response = await fetch(job.url, { headers });
      if (!response.ok && response.status !== 206) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      const length = Number(response.headers.get('content-length') || 0);
      job.totalBytes = job.size || (start + length);
      const writer = createWriteStream(temp, { flags: start > 0 && response.status === 206 ? 'a' : 'w' });
      const reader = response.body;
      for await (const chunk of reader) {
        job.receivedBytes += chunk.length;
        writer.write(chunk);
        job.updatedAt = new Date().toISOString();
      }
      await new Promise((resolve, reject) => writer.end(error => error ? reject(error) : resolve()));
      if (job.sha1) {
        const actual = await sha1File(temp);
        if (actual.toLowerCase() !== job.sha1.toLowerCase()) {
          await unlink(temp).catch(() => {});
          throw new Error(`SHA1 mismatch for ${job.name}`);
        }
      }
      await rename(temp, job.path);
      job.status = 'complete';
      job.updatedAt = new Date().toISOString();
    } catch (error) {
      job.status = 'failed';
      job.error = error.message;
      job.updatedAt = new Date().toISOString();
    }
  }
}
