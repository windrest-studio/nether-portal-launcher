// 首页皮肤渲染：用 WebGL 绘制六面盒体，贴图直接采样 64×64 皮肤原图。
import { buildSkinMesh } from './skinMesh.js';

const VERTEX_SHADER = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute vec4 aUvBounds;
uniform mat4 uProjection;
uniform mat4 uModel;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vUvBounds;
void main() {
  gl_Position = uProjection * uModel * vec4(aPosition, 1.0);
  vNormal = mat3(uModel) * aNormal;
  vUv = aUv;
  vUvBounds = aUvBounds;
}`;

const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uTexture;
uniform float uOpaque;
varying vec3 vNormal;
varying vec2 vUv;
varying vec4 vUvBounds;
void main() {
  vec2 uv = clamp(vUv, vUvBounds.xy, vUvBounds.zw);
  vec4 texel = texture2D(uTexture, uv);
  float alpha = uOpaque > 0.5 ? 1.0 : texel.a;
  if (alpha < 0.05) discard;
  vec3 normal = normalize(vNormal);
  if (!gl_FrontFacing) normal = -normal;
  vec3 lightDir = normalize(vec3(0.32, 0.78, 0.54));
  float light = 0.74 + 0.26 * max(dot(normal, lightDir), 0.0);
  gl_FragColor = vec4(texel.rgb * light, alpha);
}`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('无法创建 WebGL 着色器');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || '着色器编译失败';
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createProgram(gl) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!program) throw new Error('无法创建 WebGL 程序');
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || 'WebGL 程序链接失败';
    gl.deleteProgram(program);
    throw new Error(message);
  }
  return program;
}

function perspectiveMatrix(aspect) {
  const near = 1;
  const far = 200;
  const f = 1 / Math.tan((30 * Math.PI) / 360);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) / (near - far), -1,
    0, 0, (2 * far * near) / (near - far), 0
  ]);
}

function rotationMatrix(yaw, pitch, distance) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cx = Math.cos(pitch);
  const sx = Math.sin(pitch);
  return new Float32Array([
    cy, sx * sy, -cx * sy, 0,
    0, cx, sx, 0,
    sy, -sx * cy, cx * cy, 0,
    0, 0, -distance, 1
  ]);
}

function createGeometryBuffers(gl, geometry) {
  const position = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, position);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.positions, gl.STATIC_DRAW);

  const normal = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, normal);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.normals, gl.STATIC_DRAW);

  const uv = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uv);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.uvs, gl.STATIC_DRAW);

  const bounds = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bounds);
  gl.bufferData(gl.ARRAY_BUFFER, geometry.bounds, gl.STATIC_DRAW);

  const index = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);

  return { position, normal, uv, bounds, index, count: geometry.indices.length };
}

export function createSkinViewer(canvas, options = {}) {
  if (!canvas) throw new Error('缺少皮肤画布');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) throw new Error('当前环境不支持 WebGL，无法显示 3D 皮肤');

  const fallbackUrl = options.fallbackUrl || '/assets/skins/steve.png';
  const model = options.model === 'alex' ? 'alex' : 'steve';
  const onError = typeof options.onError === 'function' ? options.onError : () => {};
  const reducedMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mesh = buildSkinMesh(model);

  const program = createProgram(gl);
  const locations = {
    position: gl.getAttribLocation(program, 'aPosition'),
    normal: gl.getAttribLocation(program, 'aNormal'),
    uv: gl.getAttribLocation(program, 'aUv'),
    bounds: gl.getAttribLocation(program, 'aUvBounds'),
    projection: gl.getUniformLocation(program, 'uProjection'),
    model: gl.getUniformLocation(program, 'uModel'),
    texture: gl.getUniformLocation(program, 'uTexture'),
    opaque: gl.getUniformLocation(program, 'uOpaque')
  };
  const opaqueBuffers = createGeometryBuffers(gl, mesh.opaque);
  const overlayBuffers = createGeometryBuffers(gl, mesh.overlay);

  let destroyed = false;
  let raf = 0;
  let visible = true;
  let textureReady = false;
  let texture = null;
  let drag = null;
  let lastTime = 0;
  let yaw = 0.42;
  let pitch = 0.06;
  let distance = 68;
  let resizeObserver = null;
  let intersectionObserver = null;

  function drawGeometry(buffers, opaque) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.position);
    gl.enableVertexAttribArray(locations.position);
    gl.vertexAttribPointer(locations.position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.normal);
    gl.enableVertexAttribArray(locations.normal);
    gl.vertexAttribPointer(locations.normal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
    gl.enableVertexAttribArray(locations.uv);
    gl.vertexAttribPointer(locations.uv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.bounds);
    gl.enableVertexAttribArray(locations.bounds);
    gl.vertexAttribPointer(locations.bounds, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.index);
    gl.uniform1f(locations.opaque, opaque ? 1 : 0);
    gl.drawElements(gl.TRIANGLES, buffers.count, gl.UNSIGNED_SHORT, 0);
  }

  function draw() {
    if (destroyed || !textureReady || !texture) return;
    const width = canvas.width;
    const height = canvas.height;
    if (!width || !height) return;

    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.uniformMatrix4fv(locations.projection, false, perspectiveMatrix(width / height));
    gl.uniformMatrix4fv(locations.model, false, rotationMatrix(yaw, pitch, distance));
    gl.uniform1i(locations.texture, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    drawGeometry(opaqueBuffers, true);

    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    drawGeometry(overlayBuffers, false);
    gl.depthMask(true);
  }

  function resize() {
    if (destroyed) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    draw();
  }

  function frame(time) {
    raf = 0;
    if (destroyed || !textureReady || !visible || document.visibilityState === 'hidden') {
      lastTime = 0;
      return;
    }
    const delta = lastTime ? Math.min(time - lastTime, 64) : 0;
    lastTime = time;
    if (!drag && !reducedMotion) yaw += delta * 0.00022;
    draw();
    if (!reducedMotion) raf = requestAnimationFrame(frame);
  }

  function requestFrame() {
    if (destroyed || raf || !textureReady || !visible || document.visibilityState === 'hidden') return;
    raf = requestAnimationFrame(frame);
  }

  function start() {
    lastTime = 0;
    if (reducedMotion) draw();
    else requestFrame();
  }

  function uploadTexture(image) {
    const next = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, next);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (texture) gl.deleteTexture(texture);
    texture = next;
    textureReady = true;
  }

  function fail(message) {
    if (destroyed) return;
    cancelAnimationFrame(raf);
    raf = 0;
    onError(message);
  }

  function handleTextureFailure(url, allowFallback) {
    if (destroyed) return;
    if (allowFallback && url !== fallbackUrl) {
      console.warn('皮肤纹理加载失败，改用默认皮肤', url);
      loadTexture(fallbackUrl, false);
      return;
    }
    fail('皮肤纹理加载失败，请检查地址或网络');
  }

  function loadTexture(url, allowFallback) {
    const image = new Image();
    image.decoding = 'async';
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (destroyed) return;
      if (image.naturalWidth < 64 || image.naturalHeight < 64) {
        handleTextureFailure(url, allowFallback);
        return;
      }
      uploadTexture(image);
      resize();
      start();
    };
    image.onerror = () => handleTextureFailure(url, allowFallback);
    image.src = url;
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.classList.add('is-dragging');
    if (canvas.setPointerCapture && event.pointerId !== undefined) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        /* 指针已经被系统释放 */
      }
    }
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (!dx && !dy) return;
    yaw += dx * 0.012;
    pitch = Math.max(-1.05, Math.min(1.05, pitch + dy * 0.012));
    lastTime = 0;
    draw();
  }

  function onPointerUp(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag = null;
    canvas.classList.remove('is-dragging');
    if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    lastTime = 0;
    requestFrame();
  }

  function onWheel(event) {
    if (!textureReady) return;
    event.preventDefault();
    distance = Math.max(44, Math.min(96, distance * Math.exp(event.deltaY * 0.0006)));
    lastTime = 0;
    draw();
  }

  function onResize() {
    resize();
  }

  function onVisibility() {
    lastTime = 0;
    if (document.visibilityState === 'hidden') {
      cancelAnimationFrame(raf);
      raf = 0;
      return;
    }
    requestFrame();
  }

  function onContextLost(event) {
    event.preventDefault();
    fail('WebGL 上下文已丢失，请刷新页面');
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('webglcontextlost', onContextLost);
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
  }
  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      visible = entry.isIntersecting;
      lastTime = 0;
      if (visible) requestFrame();
      else {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }, { threshold: 0.01 });
    intersectionObserver.observe(canvas);
  }

  resize();
  loadTexture(options.textureUrl || fallbackUrl, true);

  return {
    dispose() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (texture) gl.deleteTexture(texture);
      gl.deleteBuffer(opaqueBuffers.position);
      gl.deleteBuffer(opaqueBuffers.normal);
      gl.deleteBuffer(opaqueBuffers.uv);
      gl.deleteBuffer(opaqueBuffers.index);
      gl.deleteBuffer(overlayBuffers.position);
      gl.deleteBuffer(overlayBuffers.normal);
      gl.deleteBuffer(overlayBuffers.uv);
      gl.deleteBuffer(overlayBuffers.index);
      gl.deleteProgram(program);
    }
  };
}