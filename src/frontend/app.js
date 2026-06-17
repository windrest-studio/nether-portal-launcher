import { api } from './api.js';
import { appState, setState, subscribe } from './state.js';
import { renderTitleBar } from './components/titleBar.js';
import { toast } from './components/toast.js';
import { renderHome } from './pages/home.js';
import { renderDownload, loadResources } from './pages/download.js';
import { renderManage } from './pages/manage.js';
import { renderCommunity, loadCommunity } from './pages/community.js';
import { renderSettings } from './pages/settings.js';

const root = document.getElementById('app');
const wallpaper = document.getElementById('wallpaper');
const renderers = { home: renderHome, download: renderDownload, manage: renderManage, community: renderCommunity, settings: renderSettings };

function navigate(tab) { setState({ activeTab: tab }); }

function render() {
  root.innerHTML = '';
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
}

async function bootstrap() {
  subscribe(render);
  try {
    const state = await api.state();
    const settings = await api.settings();
    setState({ accounts: state.accounts, installedVersions: state.installedVersions, downloads: state.downloads, settings, selectedVersionId: state.installedVersions[0]?.versionId || '' });
    const versions = await api.versions(false).catch(() => []);
    setState({ versions, resources: versions.slice(0, 40) });
    await loadCommunity().catch(() => {});
    await loadResources().catch(() => {});
  } catch (error) {
    toast(error.message, 5000);
    render();
  }
}

bootstrap();
