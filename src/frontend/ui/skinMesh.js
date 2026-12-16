// 玩家皮肤的盒体模型与 UV 展开，坐标单位为像素，模型中心位于原点。
// 布局与 Minecraft 64×64 皮肤贴图一致，外层使用略大的盒体并按原区域采样。

const TEXTURE_SIZE = 64;
// 每个面略微内收，避免采样落在图集相邻区域的边界上。
const UV_INSET = 0.02 / TEXTURE_SIZE;

function modelParts(model) {
  const armWidth = model === 'alex' ? 3 : 4;
  const armOffset = 4 + armWidth / 2;
  return [
    { name: 'head', center: [0, 12, 0], size: [8, 8, 8], uv: [0, 0], overlayUv: [32, 0], inflate: 0.5 },
    { name: 'body', center: [0, 2, 0], size: [8, 12, 4], uv: [16, 16], overlayUv: [16, 32], inflate: 0.25 },
    { name: 'rightArm', center: [-armOffset, 2, 0], size: [armWidth, 12, 4], uv: [40, 16], overlayUv: [40, 32], inflate: 0.25 },
    { name: 'leftArm', center: [armOffset, 2, 0], size: [armWidth, 12, 4], uv: [32, 48], overlayUv: [48, 48], inflate: 0.25 },
    { name: 'rightLeg', center: [-1.9, -10, -0.1], size: [4, 12, 4], uv: [0, 16], overlayUv: [0, 32], inflate: 0.25 },
    { name: 'leftLeg', center: [1.9, -10, -0.1], size: [4, 12, 4], uv: [16, 48], overlayUv: [0, 48], inflate: 0.25 }
  ];
}

function emptyGeometry() {
  return { positions: [], normals: [], uvs: [], bounds: [], indices: [] };
}

function pushFace(target, corners, normal, uvList, uvBounds) {
  const base = target.positions.length / 3;
  for (let index = 0; index < 4; index += 1) {
    target.positions.push(...corners[index]);
    target.normals.push(...normal);
    target.uvs.push(...uvList[index]);
    target.bounds.push(...uvBounds);
  }
  target.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function faceRect(face, u, v, width, height, depth) {
  switch (face) {
    case 'front':
      return [u + depth, v + depth, width, height];
    case 'back':
      return [u + width + depth * 2, v + depth, width, height];
    case 'right':
      return [u, v + depth, depth, height];
    case 'left':
      return [u + width + depth, v + depth, depth, height];
    case 'top':
      return [u + depth, v, width, depth];
    case 'bottom':
      return [u + width + depth, v, width, depth];
    default:
      return [u, v, width, height];
  }
}

function pushBox(target, part, layer) {
  const inflate = layer === 'overlay' ? part.inflate : 0;
  const [cx, cy, cz] = part.center;
  const width = part.size[0] + inflate * 2;
  const height = part.size[1] + inflate * 2;
  const depth = part.size[2] + inflate * 2;
  const x0 = cx - width / 2;
  const x1 = cx + width / 2;
  const y0 = cy - height / 2;
  const y1 = cy + height / 2;
  const z0 = cz - depth / 2;
  const z1 = cz + depth / 2;

  const [u, v] = layer === 'overlay' ? part.overlayUv : part.uv;
  const baseWidth = part.size[0];
  const baseHeight = part.size[1];
  const baseDepth = part.size[2];

  const faces = [
    {
      name: 'front',
      normal: [0, 0, 1],
      corners: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
      flipV: false
    },
    {
      name: 'back',
      normal: [0, 0, -1],
      corners: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
      flipV: false
    },
    {
      name: 'right',
      normal: [-1, 0, 0],
      corners: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]],
      flipV: false
    },
    {
      name: 'left',
      normal: [1, 0, 0],
      corners: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
      flipV: false
    },
    {
      name: 'top',
      normal: [0, 1, 0],
      corners: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]],
      flipV: false
    },
    {
      name: 'bottom',
      normal: [0, -1, 0],
      corners: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
      flipV: true
    }
  ];

  for (const face of faces) {
    const [rx, ry, rw, rh] = faceRect(face.name, u, v, baseWidth, baseHeight, baseDepth);
    const left = rx / TEXTURE_SIZE + UV_INSET;
    const right = (rx + rw) / TEXTURE_SIZE - UV_INSET;
    const top = 1 - ry / TEXTURE_SIZE - UV_INSET;
    const bottom = 1 - (ry + rh) / TEXTURE_SIZE + UV_INSET;
    const uvList = face.flipV
      ? [[left, top], [right, top], [right, bottom], [left, bottom]]
      : [[left, bottom], [right, bottom], [right, top], [left, top]];
    pushFace(target, face.corners, face.normal, uvList, [left, bottom, right, top]);
  }
}

function finishGeometry(target) {
  return {
    positions: new Float32Array(target.positions),
    normals: new Float32Array(target.normals),
    uvs: new Float32Array(target.uvs),
    bounds: new Float32Array(target.bounds),
    indices: new Uint16Array(target.indices)
  };
}

export function buildSkinMesh(model = 'steve') {
  const parts = modelParts(model === 'alex' ? 'alex' : 'steve');
  const opaque = emptyGeometry();
  const overlay = emptyGeometry();
  for (const part of parts) {
    pushBox(opaque, part, 'opaque');
    pushBox(overlay, part, 'overlay');
  }
  return { opaque: finishGeometry(opaque), overlay: finishGeometry(overlay) };
}