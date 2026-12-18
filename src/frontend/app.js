import { api } from './api.js';
import { appState, setState, subscribe } from './state.js';
import { renderTitleBar, updateTitleBar } from './components/titleBar.js';
import { toast } from './components/toast.js';
import { closeOverlays } from './components/overlay.js';
import { createRegistry } from './core/registry.js';
import { MODULE_LOADERS } from './core/manifests.js';
import { createRouter } from './core/router.js';
import { createNavigation } from './core/navigation.js';
import { deriveLayout, applyModuleLayout } from './core/layout.js';
import { installResponsiveProfile } from './ui/responsive.js';

const root = document.getElementById('app');
const wallpaperStack = document.getElementById('wallpaper-stack');
const layers = [...wallpaperStack.querySelectorAll('.wallpaper-layer')];

const registry = createRegistry();
const moduleCache = new Map();

let router = null;
let navigation = null;
let activeLayer = 0;
let activeWallpaper = '';
let renderedTab = '';
let shellBuilt = false;
let homeSignature = '';
let renderToken = 0;

function loadModule(module) {
  if (!moduleCache.has(module.id)) moduleCache.set(module.id, module.load());
  return moduleCache.get(module.id);
}

async function refreshModule(id) {
  const module = registry.get(id);
  if (!module) return;
  const namespace = await loadModule(module);
  if (typeof namespace.onEnter === 'function') await namespace.onEnter();
}

function renderShell() {
  root.innerHTML = '';
  const titleBar = document.createElement('header');
  titleBar.className = 'title-bar';
  titleBar.dataset.role = 'title-bar';
  root.appendChild(titleBar);
  renderTitleBar(titleBar, navigate, { navItems: registry.getNavItems() });

  const area = document.createElement('section');
  area.className = 'content-area';
  for (const module of registry.getAll()) {
    const page = document.createElement('section');
    page.className = 'page';
    page.dataset.page = module.id;
    applyModuleLayout(page, module);
    area.appendChild(page);
  }
  root.appendChild(area);

  const layout = deriveLayout(registry.getNavItems());
  root.dataset.navigation = layout.hasNavigation ? 'visible' : 'hidden';
  root.dataset.modules = String(registry.getAll().length);
  shellBuilt = true;
}

function navigate(tab, options = {}) {
  if (!registry.get(tab)) return;
  if (tab === appState.activeTab) return;
  closeOverlays();
  setState({ activeTab: tab });
  if (navigation) navigation.setActive(tab);
  if (options.updateHash !== false && router) {
    const href = router.hrefFor(tab);
    if (window.location.hash !== href) window.location.hash = href;
  }
}

function pageElement(tab) {
  return root.querySelector(`.page[data-page="${tab}"]`);
}

async function renderActivePage(force = false) {
  const tab = appState.activeTab;
  if (!force && renderedTab === tab) return;
  const module = registry.get(tab) || registry.getAll()[0];
  if (!module) return;
  const token = ++renderToken;
  for (const page of root.querySelectorAll('.page')) page.classList.toggle('is-active', page.dataset.page === module.id);
  renderedTab = module.id;
  try {
    const namespace = await loadModule(module);
    if (token !== renderToken) return;
    const target = pageElement(module.id);
    if (!target) return;
    namespace.render(target);
    if (typeof namespace.onEnter === 'function') await namespace.onEnter();
  } catch (error) {
    if (token !== renderToken) return;
    toast(error.message, 4000);
  }
}

function appearanceSettings() {
  const stored = appState.settings?.user || appState.settings || {};
  const appearance = stored.appearance || {};
  const profile = appState.interfaceProfile || {};
  return {
    theme: appearance.theme || profile.theme || 'light',
    accentColor: appearance.accentColor || profile.accentColor || '#48BDFB',
    style: appearance.style || profile.style || 'current',
    layout: appearance.layout || profile.layout || 'standard',
    backgroundKind: appearance.backgroundKind || profile.backgroundKind || 'gradient',
    backgroundImage: appearance.backgroundImage || profile.backgroundImage || '',
    motionLevel: appearance.motionLevel || profile.motionLevel || 'standard',
    language: appearance.language || profile.language || 'zh-CN'
  };
}

function applyAppearance() {
  const appearance = appearanceSettings();
  const rootElement = document.documentElement;
  rootElement.dataset.theme = appearance.theme;
  rootElement.dataset.style = appearance.style;
  rootElement.dataset.layout = appearance.layout;
  rootElement.dataset.motion = appearance.motionLevel;
  rootElement.dataset.backgroundKind = appearance.backgroundKind;
  rootElement.style.setProperty('--accent', appearance.accentColor);
  rootElement.style.setProperty('--custom-wallpaper', appearance.backgroundImage ? `url("${appearance.backgroundImage.replaceAll('"', '%22')}")` : 'none');
  // 纯色与渐变没有独立壁纸，直接按浅色底面配置顶栏与时钟文字。
  if (appearance.backgroundKind !== 'image') applyWallpaperTone(true);
}

function applyState() {
  if (!shellBuilt) return;
  applyAppearance();
  document.documentElement.dataset.activeTab = appState.activeTab;
  updateTitleBar(root.querySelector('[data-role="title-bar"]'));
  for (const button of root.querySelectorAll('.nav-item')) {
    button.classList.toggle('is-active', button.dataset.tab === appState.activeTab);
    button.setAttribute('aria-current', button.dataset.tab === appState.activeTab ? 'page' : 'false');
  }
  wallpaperStack.classList.toggle('is-blurred', appState.activeTab !== 'home');
  if (appState.activeTab === 'home') {
    const signature = [
      appState.accounts.selectedAccountId,
      appState.selectedVersionId,
      appState.instances.selectedInstanceId,
      appState.instances.instances.length,
      appState.installedVersions.length
    ].join('|');
    if (signature !== homeSignature) {
      homeSignature = signature;
      renderActivePage(true);
      return;
    }
  }
  renderActivePage();
}

/* ------------------------------ 壁纸 ------------------------------ */

function wallpaperCandidates() {
  const width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
  const height = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
  const custom = appearanceSettings().backgroundImage || '';
  const list = [];
  if (custom) list.push(custom);
  list.push(`/assets/wallpapers/${width}x${height}.png`);
  list.push(`/assets/wallpapers/${width}x${height}.jpg`);
  list.push('/assets/wallpapers/default.png');
  list.push('/assets/wallpapers/default.jpg');
  return [...new Set(list)];
}

function probeImage(url) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(url);
    image.onerror = () => resolve('');
    image.src = url;
  });
}

async function applyWallpaper(force = false) {
  for (const candidate of wallpaperCandidates()) {
    const found = await probeImage(candidate);
    if (!found) continue;
    if (!force && found === activeWallpaper) return;
    const next = layers[1 - activeLayer];
    next.style.backgroundImage = `url("${found}")`;
    next.classList.add('is-visible');
    layers[activeLayer].classList.remove('is-visible');
    activeLayer = 1 - activeLayer;
    activeWallpaper = found;
    document.documentElement.style.setProperty('--clock-wallpaper', `url("${found.replaceAll('"', '%22')}")`);
    sampleWallpaper(found);
    return;
  }
}

function applyWallpaperTone(light) {
  document.documentElement.dataset.wallpaperTone = light ? 'light' : 'dark';
  document.documentElement.style.setProperty('--clock-color', light ? '#101418' : '#ffffff');
  document.documentElement.style.setProperty('--clock-fill', light ? 'rgba(16, 20, 24, 0.86)' : 'rgba(255, 255, 255, 0.94)');
  document.documentElement.style.setProperty('--clock-stroke', light ? 'rgba(16, 20, 24, 0.92)' : 'rgba(255, 255, 255, 0.90)');
  document.documentElement.style.setProperty('--clock-wash-a', light ? 'rgba(10, 16, 22, 0.66)' : 'rgba(255, 255, 255, 0.96)');
  document.documentElement.style.setProperty('--clock-wash-b', light ? 'rgba(10, 16, 22, 0.38)' : 'rgba(255, 255, 255, 0.78)');
  document.documentElement.style.setProperty('--clock-scrim', light ? 'rgba(255, 255, 255, 0.18)' : 'rgba(4, 10, 18, 0.44)');
}

function sampleWallpaper(url) {
  // 壁纸文件仍可预加载，但纯色与渐变模式下不参与取色。
  if (appearanceSettings().backgroundKind !== 'image') {
    applyWallpaperTone(true);
    return;
  }
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 48;
    canvas.height = 48;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    context.drawImage(image, 0, 0, 48, 48);
    let total = 0;
    let count = 0;
    try {
      const data = context.getImageData(12, 12, 24, 24).data;
      for (let index = 0; index < data.length; index += 4) {
        total += 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
        count += 1;
      }
    } catch {
      return;
    }
    const luminance = count ? total / count / 255 : 0.4;
    applyWallpaperTone(luminance > 0.62);
  };
  image.src = url;
}

/* ------------------------------ 启动 ------------------------------ */

async function bootstrap() {
  try {
    await registry.discover(MODULE_LOADERS);
  } catch (error) {
    root.innerHTML = `<div class="boot-error" role="alert">界面模块加载失败：${String(error.message).replaceAll('<', '&lt;')}</div>`;
    console.error(error);
    return;
  }

  router = createRouter(registry);
  navigation = createNavigation(registry);
  setState({ activeTab: router.readLocation(window.location) });
  renderShell();
  subscribe(() => applyState());

  installResponsiveProfile(document.documentElement, () => {
    applyWallpaper(true);
  });
  window.addEventListener('hashchange', () => {
    const next = router.readLocation(window.location);
    if (next !== appState.activeTab) navigate(next, { updateHash: false });
  });

  await applyWallpaper(true);

  try {
    const [state, settings, profile] = await Promise.all([
      api.state(),
      api.settings(),
      api.interfaceProfile().catch(() => null)
    ]);
    if (profile?.accentColor) document.documentElement.style.setProperty('--accent', profile.accentColor);
    setState({
      accounts: state.accounts,
      installedVersions: state.installedVersions,
      downloads: state.downloads,
      instances: state.instances,
      content: state.content || [],
      settings,
      interfaceProfile: profile,
      selectedVersionId: state.instances?.selected?.versionId || state.installedVersions[0]?.versionId || ''
    });
    applyAppearance();
    applyWallpaper(true);
    renderActivePage(true);
  } catch (error) {
    toast(error.message, 5000);
  }

  api.versions(false)
    .then(versions => {
      setState({ versions });
      if (appState.activeTab === 'download') refreshModule('download').catch(error => console.warn('download refresh failed', error));
    })
    .catch(error => console.warn('version list failed', error));
  api.updates()
    .then(result => setState({ updateInfo: result }))
    .catch(error => console.warn('update check failed', error));
}

bootstrap();
