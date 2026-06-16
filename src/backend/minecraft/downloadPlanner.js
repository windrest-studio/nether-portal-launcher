import { join } from 'node:path';
import { allowedByRules, nativeClassifierKey } from './ruleEvaluator.js';

export function libraryPathFromName(name) {
  const [group, artifact, version] = name.split(':');
  if (!group || !artifact || !version) throw new Error(`Invalid Maven coordinate: ${name}`);
  return join(...group.split('.'), artifact, version, `${artifact}-${version}.jar`);
}

function libraryDownloadInfo(library) {
  const artifact = library.downloads?.artifact;
  if (artifact?.url) return artifact;
  return null;
}

function nativeDownloadInfo(library) {
  const key = nativeClassifierKey();
  const classifierTemplate = library.natives?.[key];
  if (!classifierTemplate) return null;
  const classifier = classifierTemplate.replace('${arch}', process.arch === 'x64' ? '64' : '32');
  return library.downloads?.classifiers?.[classifier] || null;
}

export function createVersionDownloadPlan(versionJson, directories, context) {
  const plan = [];
  const client = versionJson.downloads?.client;
  if (client?.url) {
    plan.push({ type: 'client', name: `${versionJson.id}.jar`, url: client.url, sha1: client.sha1, size: client.size, path: join(directories.versions, versionJson.id, `${versionJson.id}.jar`) });
  }
  for (const library of versionJson.libraries || []) {
    if (!allowedByRules(library.rules, context)) continue;
    const artifact = libraryDownloadInfo(library);
    if (artifact?.url) plan.push({ type: 'library', name: library.name, url: artifact.url, sha1: artifact.sha1, size: artifact.size, path: join(directories.libraries, artifact.path || libraryPathFromName(library.name)) });
    const native = nativeDownloadInfo(library);
    if (native?.url) plan.push({ type: 'native', name: `${library.name}:native`, url: native.url, sha1: native.sha1, size: native.size, path: join(directories.libraries, native.path || libraryPathFromName(library.name)) });
  }
  return plan;
}

export function createAssetDownloadPlan(assetIndex, directories, resourcesBaseUrl) {
  return Object.entries(assetIndex.objects || {}).map(([name, object]) => {
    const prefix = object.hash.slice(0, 2);
    return { type: 'asset', name, url: `${resourcesBaseUrl}/${prefix}/${object.hash}`, sha1: object.hash, size: object.size, path: join(directories.assets, 'objects', prefix, object.hash) };
  });
}

export function classpathForVersion(versionJson, directories, context) {
  const entries = [];
  for (const library of versionJson.libraries || []) {
    if (!allowedByRules(library.rules, context)) continue;
    const artifact = libraryDownloadInfo(library);
    if (artifact?.path) entries.push(join(directories.libraries, artifact.path));
  }
  entries.push(join(directories.versions, versionJson.id, `${versionJson.id}.jar`));
  return entries;
}
