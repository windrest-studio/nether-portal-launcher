import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { ensureDirectory, readJsonFile, writeJsonFile, removePath } from '../storage/projectPaths.js';
import { INSTANCES_FILE } from '../../shared/constants.js';
import { requireString, nowIso, toSafeFileSegment } from '../../shared/validation.js';

function defaultInstancePath(name) {
  return join(process.cwd(), '.runtime', 'instances', toSafeFileSegment(name));
}

export class InstanceStore {
  constructor() {
    this.path = join(process.cwd(), '.runtime', INSTANCES_FILE);
    this.instances = [];
    this.selectedInstanceId = '';
  }

  async load() {
    const state = await readJsonFile(this.path, { selectedInstanceId: '', instances: [] });
    this.instances = Array.isArray(state.instances) ? state.instances : [];
    this.selectedInstanceId = state.selectedInstanceId || this.instances[0]?.id || '';
  }

  async save() {
    await writeJsonFile(this.path, { selectedInstanceId: this.selectedInstanceId, instances: this.instances });
  }

  list() {
    return { selectedInstanceId: this.selectedInstanceId, instances: this.instances };
  }

  selected() {
    return this.instances.find(instance => instance.id === this.selectedInstanceId) || null;
  }

  async create({ name, versionId = '', loader = 'none', accountId = '', icon = '', previewImage = '' }) {
    const instanceName = requireString(name, 'instance name');
    const directory = defaultInstancePath(instanceName);
    await ensureDirectory(directory);
    const instance = { id: randomUUID(), name: instanceName, versionId, loader, accountId, directory, icon, previewImage, javaPath: '', memoryMinMb: 1024, memoryMaxMb: 4096, environment: {}, enabledMods: [], resourcePacks: [], shaderPacks: [], worlds: [], servers: [], createdAt: nowIso(), updatedAt: nowIso() };
    this.instances.push(instance);
    this.selectedInstanceId = instance.id;
    await this.save();
    return this.list();
  }

  async select(id) {
    if (!this.instances.some(instance => instance.id === id)) throw new Error('Instance does not exist');
    this.selectedInstanceId = id;
    await this.save();
    return this.list();
  }

  async update(id, patch) {
    const instance = this.instances.find(item => item.id === id);
    if (!instance) throw new Error('Instance does not exist');
    const allowed = ['name', 'versionId', 'loader', 'accountId', 'icon', 'previewImage', 'javaPath', 'memoryMinMb', 'memoryMaxMb', 'environment', 'enabledMods', 'resourcePacks', 'shaderPacks', 'worlds', 'servers'];
    for (const key of allowed) if (Object.hasOwn(patch, key)) instance[key] = patch[key];
    instance.updatedAt = nowIso();
    await this.save();
    return this.list();
  }

  async duplicate(id, name) {
    const source = this.instances.find(item => item.id === id);
    if (!source) throw new Error('Instance does not exist');
    const clone = { ...source, id: randomUUID(), name: requireString(name, 'instance name'), directory: defaultInstancePath(name), createdAt: nowIso(), updatedAt: nowIso() };
    await ensureDirectory(clone.directory);
    this.instances.push(clone);
    this.selectedInstanceId = clone.id;
    await this.save();
    return this.list();
  }

  async remove(id, removeFiles = false) {
    const instance = this.instances.find(item => item.id === id);
    this.instances = this.instances.filter(item => item.id !== id);
    if (this.selectedInstanceId === id) this.selectedInstanceId = this.instances[0]?.id || '';
    await this.save();
    if (removeFiles && instance) await removePath(instance.directory);
    return this.list();
  }
}
