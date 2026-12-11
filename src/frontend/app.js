import { api } from './api.js';
import { appState, setState, subscribe } from './state.js';
import { renderTitleBar, updateTitleBar } from './components/titleBar.js';
import { toast } from './components/toast.js';
import { closeOverlays } from './components/overlay.js';
import { renderHome } from './pages/home.js';
import { renderDownload, loadResources } from './pages/download.js';
import { renderManage, loadManagement } from './pages/manage.js';
import { renderCommunity, loadFeed } from './pages/community.js';
import { renderSettings } from './pages/settings.js';
import { installResponsiveProfile } from './ui/responsive.js';

const root = document.getElementById('app');
const wallpaperStack = document.getElementById('wallpaper-stack');
const layers = [...wallpaperStack.querySelectorAll('.wallpaper-layer')];
const renderers = { home: renderHome, download: renderDownload, manage: renderManage, community: renderCommunity, settings: renderSettings };

let activeLayer = 0;
let activeWallpaper = '';
let renderedTab = '';
let shellBuilt = false;
let homeSignature = '';

function renderShell() {
  root.innerHTML = '';
  const titleBar = document.createElement('header');
  titleBar.className = 'title-bar';
  titleBar.dataset.role = 'title-bar';
  root.appendChild(titleBar);
  renderTitleBar(titleBar, navigate);

  const area = document.createElement('section');
  area.className = 'content-area';
  for (const tab of Object.keys(renderers)) {
    const page = document.createElement('section');
    page.className = 'page';
    page.dataset.page = tab;
    area.appendChild(page);
  }
  root.appendChild(area);
  shellBuilt = true;
}

function navigate(tab) {
  if (tab === appState.activeTab) return;
  closeOverlays();
  setState({ activeTab: tab });
}

function pageElement(tab) {
  return root.querySelector(`.page[data-page="${tab}"]`);
}

function renderActivePage(force = false) {
  const tab = appState.activeTab;
  if (!force && renderedTab === tab) return;
  for (const page of root.querySelectorAll('.page')) page.classList.toggle('is-active', page.dataset.page === tab);
  renderedTab = tab;
  renderers[tab](pageElement(tab));
  if (tab === 'download') loadResources().catch(error => toast(error.message, 4000));
  if (tab === 'community') loadFeed().catch(error => toast(error.message, 4000));
  if (tab === 'manage') loadManagement().catch(error => toast(error.message, 4000));
}

function applyState() {
  if (!shellBuilt) return;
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
      if (renderedTab !== 'home') return renderActivePage();
      renderers.home(pageElement('home'));
      return;
    }
  }
  renderActivePage();
}

/* ------------------------------ 壁纸 ------------------------------ */

function wallpaperCandidates() {
  const width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
  const height = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
  const custom = appState.interfaceProfile?.backgroundImage || appState.settings?.appearance?.backgroundImage || '';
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
    syncDepthLayer(found);
    sampleWallpaper(found);
    return;
  }
}

async function syncDepthLayer(wallpaperUrl) {
  const candidate = wallpaperUrl.replace(/\.(png|jpe?g|webp)(\?.*)?$/i, '-foreground.png');
  if (candidate === wallpaperUrl) return;
  const found = await probeImage(candidate);
  document.documentElement.style.setProperty('--depth-image', found ? `url("${found.replaceAll('"', '%22')}")` : 'none');
  document.documentElement.dataset.hasDepth = found ? 'true' : 'false';
}

function sampleWallpaper(url) {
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
    const light = luminance > 0.62;
    document.documentElement.dataset.wallpaperTone = light ? 'light' : 'dark';
    document.documentElement.style.setProperty('--clock-color', light ? '#101418' : '#ffffff');
    document.documentElement.style.setProperty('--clock-wash-a', light ? 'rgba(10, 16, 22, 0.66)' : 'rgba(255, 255, 255, 0.96)');
    document.documentElement.style.setProperty('--clock-wash-b', light ? 'rgba(10, 16, 22, 0.38)' : 'rgba(255, 255, 255, 0.78)');
    document.documentElement.style.setProperty('--clock-spec', light ? '0.20' : '0.92');
    document.documentElement.style.setProperty('--clock-depth', light ? 'rgba(6, 12, 20, 0.24)' : 'rgba(2, 8, 16, 0.34)');
    document.documentElement.style.setProperty('--clock-scrim', light ? 'rgba(255, 255, 255, 0.18)' : 'rgba(4, 10, 18, 0.44)');
    document.documentElement.style.setProperty('--clock-rim-alpha', light ? '0.34' : '0.62');
  };
  image.src = url;
}

/* ------------------------------ 启动 ------------------------------ */

async function bootstrap() {
  renderShell();
  subscribe(() => applyState());
  installResponsiveProfile(document.documentElement, () => {
    applyWallpaper(true);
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
    applyWallpaper(true);
    renderActivePage(true);
  } catch (error) {
    toast(error.message, 5000);
  }

  api.versions(false)
    .then(versions => {
      setState({ versions });
      if (appState.activeTab === 'download') loadResources().catch(() => {});
    })
    .catch(() => {});
  api.updates()
    .then(result => setState({ updateInfo: result }))
    .catch(() => {});
}

bootstrap();
