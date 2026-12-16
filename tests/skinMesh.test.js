import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSkinMesh } from '../src/frontend/ui/skinMesh.js';

function bounds(geometry) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < geometry.positions.length; index += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      const value = geometry.positions[index + axis];
      min[axis] = Math.min(min[axis], value);
      max[axis] = Math.max(max[axis], value);
    }
  }
  return { min, max };
}

test('skin mesh builds six parts for base and overlay layers', () => {
  const mesh = buildSkinMesh('steve');
  for (const layer of [mesh.opaque, mesh.overlay]) {
    assert.equal(layer.positions.length, 144 * 3);
    assert.equal(layer.normals.length, 144 * 3);
    assert.equal(layer.uvs.length, 144 * 2);
    assert.equal(layer.bounds.length, 144 * 4);
    assert.equal(layer.indices.length, 216);
    for (let offset = 0; offset < layer.bounds.length; offset += 4) {
      const [left, bottom, right, top] = layer.bounds.slice(offset, offset + 4);
      assert.ok(left >= 0 && bottom >= 0 && right <= 1 && top <= 1);
      assert.ok(left < right && bottom < top);
    }
    for (const index of layer.indices) assert.ok(index < 144);
  }
  assert.ok(mesh.opaque.indices instanceof Uint16Array);
});

test('classic and slim models differ only in arm width', () => {
  const classic = buildSkinMesh('steve').opaque;
  const slim = buildSkinMesh('alex').opaque;
  const classicBounds = bounds(classic);
  const slimBounds = bounds(slim);
  assert.deepEqual(classicBounds.min.map(value => Math.round(value * 100) / 100), [-8, -16, -4]);
  assert.deepEqual(classicBounds.max.map(value => Math.round(value * 100) / 100), [8, 16, 4]);
  assert.deepEqual(slimBounds.min.map(value => Math.round(value * 100) / 100), [-7, -16, -4]);
  assert.deepEqual(slimBounds.max.map(value => Math.round(value * 100) / 100), [7, 16, 4]);
});

test('overlay layer maps the original texture rectangles onto inflated boxes', () => {
  const mesh = buildSkinMesh('steve');
  const overlayBounds = bounds(mesh.overlay);
  assert.deepEqual(overlayBounds.min.map(value => Math.round(value * 100) / 100), [-8.25, -16.25, -4.5]);
  assert.deepEqual(overlayBounds.max.map(value => Math.round(value * 100) / 100), [8.25, 16.5, 4.5]);

  const headFront = [...mesh.opaque.uvs.slice(0, 8)];
  const expected = [0.125, 0.75, 0.25, 0.75, 0.25, 0.875, 0.125, 0.875];
  headFront.forEach((value, index) => assert.ok(Math.abs(value - expected[index]) < 0.001));
  const overlayHeadFront = [...mesh.overlay.uvs.slice(0, 8)];
  const overlayExpected = [0.625, 0.75, 0.75, 0.75, 0.75, 0.875, 0.625, 0.875];
  overlayHeadFront.forEach((value, index) => assert.ok(Math.abs(value - overlayExpected[index]) < 0.001));
});

test('all face normals are unit length and faces keep consistent winding', () => {
  const mesh = buildSkinMesh('alex');
  for (const layer of [mesh.opaque, mesh.overlay]) {
    for (let offset = 0; offset < layer.normals.length; offset += 3) {
      const x = layer.normals[offset];
      const y = layer.normals[offset + 1];
      const z = layer.normals[offset + 2];
      assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-6);
    }
    for (let offset = 0; offset < layer.indices.length; offset += 6) {
      const [a, b, c] = [layer.indices[offset], layer.indices[offset + 1], layer.indices[offset + 2]];
      const p = index => [layer.positions[index * 3], layer.positions[index * 3 + 1], layer.positions[index * 3 + 2]];
      const [p0, p1, p2] = [p(a), p(b), p(c)];
      const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const normal = [layer.normals[a * 3], layer.normals[a * 3 + 1], layer.normals[a * 3 + 2]];
      assert.ok(cross[0] * normal[0] + cross[1] * normal[1] + cross[2] * normal[2] > 0);
    }
  }
});