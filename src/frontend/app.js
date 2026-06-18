import { api } from './api.js';
import { appState, setState, subscribe } from './state.js';
import { renderTitleBar } from './components/titleBar.js';
import { toast } from './components/toast.js';
import { renderHome } from './pages/home.js';
import { renderDownload, loadResources } from './pages/download.js';
import { renderManage, loadManagement } from './pages/manage.js';
import { renderCommunity, loadCommunity } from './pages/community.js';
import { renderSettings } from './pages/settings.js';
import { installResponsiveProfile } from './ui/responsive.js';

const root = document.getElementById('app');
const wallpaper = document.getElementById('wallpaper');
const renderers = { home: renderHome, download: renderDownload, manage: renderManage, community: renderCommunity, settings: renderSettings };

function navigate(tab) {
  setState({ activeTab: tab });
}

function applyInterfaceProfile(profile) {
  if (!profile) return;
  document.documentElement.style.setProperty('--accent', profile.accentColor || '#48BDFB');
  document.documentElement.dataset.theme = profile.theme || 'light';
  document.documentElement.dataset.motion = profile.motionLevel || 'standard';
  if (profile.backgroundKind === 'custom' && profile.backgroundImage) wallpaper.style.backgroundImage = `url(${CSS.escape(profile.backgroundImage)})`;
}

function render() {
  root.innerHTML = '';
  document.documentElement.dataset.activeTab = appState.activeTab;
  renderTitleBar(root, navigate);
  const area = document.createElement('section');
  area.className = 'content-area';
  for (const key of Object.keys(renderers)) {
    const page = document.createElement('section');
    page.className = `page ${appState.activeTab === key ? 'active' : ''}`;
    page.dataset.page = key;
    renderers[key](page);
    area.appendChild(page);
  }
  root.appendChild(area);
  wallpaper.classList.toggle('blurred', appState.activeTab !== 'home');
  applyInterfaceProfile(appState.interfaceProfile);
}

async function installServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('/service-worker.js', { scope: '/' });
  } catch (error) {
    console.warn(error.message);
  }
}

async function bootstrap() {
  subscribe(render);
  installResponsiveProfile(document.documentElement, viewport => setState({ viewport }));
  await installServiceWorker();
  try {
    const state = await api.state();
    const settings = await api.settings();
    const profile = await api.interfaceProfile().catch(() => null);
    setState({
      accounts: state.accounts,
      installedVersions: state.installedVersions,
      downloads: state.downloads,
      instances: state.instances,
      servers: state.servers,
      settings,
      interfaceProfile: profile,
      content: state.content || [],
      selectedVersionId: state.instances?.selected?.versionId || state.installedVersions[0]?.versionId || ''
    });
    const versions = await api.versions(false).catch(() => []);
    setState({ versions, resources: versions.slice(0, 48) });
    await loadManagement().catch(() => {});
    await loadCommunity().catch(() => {});
    await loadResources().catch(() => {});
  } catch (error) {
    toast(error.message, 5000);
    render();
  }
}

bootstrap();
