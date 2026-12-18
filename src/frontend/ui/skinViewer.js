// 首页皮肤预览：渲染交给 Minevo3D，这里只处理装载顺序、默认皮肤和销毁。
const DEFAULT_SKIN = '/assets/skins/steve.png';

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createSkinViewer(container, options = {}) {
  if (!container) throw new Error('缺少皮肤容器');

  const onError = typeof options.onError === 'function' ? options.onError : () => {};
  const textureUrl = options.textureUrl || DEFAULT_SKIN;
  const reducedMotion = prefersReducedMotion();
  let viewer = null;
  let loaded = false;
  let created = false;
  let disposed = false;

  import('../vendor/minevo3d/minevo3d.js')
    .then(({ CharacterViewer }) => {
      if (disposed) return;
      loaded = true;

      viewer = new CharacterViewer(container, {
        skin: null,
        skinFilter: 'nearest',
        animation: reducedMotion ? null : 'idle',
        animationSpeed: 0.8,
        autoRotate: reducedMotion ? false : { speed: 12, resumeDelay: 2800 },
        background: null,
        shadow: false,
        globalLight: { ambient: 0.85, directional: 0.3 },
        grid: false,
        maxPixelRatio: 2,
        controls: { rotate: true, zoom: true, pan: false, enableDamping: true, minDistance: 40, maxDistance: 96 },
        camera: { distance: 54, azimuth: 26, polar: 82, zoom: 1.06, minZoom: 0.8, maxZoom: 1.5 }
      });
      created = true;

      const load = source => viewer.setSkin(source);
      return load(textureUrl).catch(error => {
        if (textureUrl === DEFAULT_SKIN) throw error;
        return load(DEFAULT_SKIN);
      });
    })
    .catch(() => {
      if (disposed) return;
      if (viewer) {
        viewer.dispose();
        viewer = null;
      }
      container.replaceChildren();
      const message = loaded
        ? '当前浏览器无法创建 WebGL 2 上下文'
        : '皮肤渲染模块加载失败，请刷新页面';
      onError(created ? '皮肤纹理加载失败，请检查网络或账户状态' : message);
    });

  return {
    dispose() {
      disposed = true;
      if (viewer) {
        viewer.dispose();
        viewer = null;
      }
    }
  };
}