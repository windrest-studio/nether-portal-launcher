import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { readJsonFile, writeJsonFile } from '../storage/projectPaths.js';
import { SERVERS_FILE } from '../../shared/constants.js';
import { requireString, nowIso } from '../../shared/validation.js';

export class ServerStore {
  constructor() {
    this.path = join(process.cwd(), '.runtime', SERVERS_FILE);
    this.servers = [];
  }

  async load() {
    const state = await readJsonFile(this.path, { servers: [] });
    this.servers = Array.isArray(state.servers) ? state.servers : [];
  }

  async save() {
    await writeJsonFile(this.path, { servers: this.servers });
  }

  list() { return this.servers; }

  async add({ name, address, port = 25565, notes = '', authenticationServer = '' }) {
    const server = { id: randomUUID(), name: requireString(name, 'server name'), address: requireString(address, 'server address'), port: Number(port || 25565), notes, authenticationServer, favorite: true, createdAt: nowIso(), updatedAt: nowIso() };
    this.servers.push(server);
    await this.save();
    return this.list();
  }

  async update(id, patch) {
    const server = this.servers.find(item => item.id === id);
    if (!server) throw new Error('Server does not exist');
    for (const key of ['name', 'address', 'port', 'notes', 'authenticationServer', 'favorite']) if (Object.hasOwn(patch, key)) server[key] = key === 'port' ? Number(patch[key]) : patch[key];
    server.updatedAt = nowIso();
    await this.save();
    return this.list();
  }

  async remove(id) {
    this.servers = this.servers.filter(item => item.id !== id);
    await this.save();
    return this.list();
  }

  directConnectArguments(id) {
    const server = this.servers.find(item => item.id === id);
    if (!server) throw new Error('Server does not exist');
    return ['--server', server.address, '--port', String(server.port)];
  }
}
