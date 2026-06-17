import test from 'node:test';
import assert from 'node:assert/strict';
import { libraryPathFromName, createVersionDownloadPlan } from '../src/backend/minecraft/downloadPlanner.js';

test('Maven coordinate path is stable', () => {
  assert.equal(libraryPathFromName('org.lwjgl:lwjgl:3.3.3').replaceAll('\\\\','/'), 'org/lwjgl/lwjgl/3.3.3/lwjgl-3.3.3.jar');
});

test('version download plan includes client and allowed libraries', () => {
  const plan = createVersionDownloadPlan({ id: '1.20.6', downloads: { client: { url: 'https://example/client.jar', sha1: 'a', size: 1 } }, libraries: [{ name: 'a:b:1', downloads: { artifact: { url: 'https://example/lib.jar', path: 'a/b/1/b-1.jar', sha1: 'b', size: 2 } } }] }, { versions: '/v', libraries: '/l' }, { os: { name: 'linux', arch: 'x86_64', version: '' }, features: {} });
  assert.equal(plan.length, 2);
  assert.equal(plan[0].type, 'client');
});
