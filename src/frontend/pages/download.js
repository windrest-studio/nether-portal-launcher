import { appState, setState } from '../state.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { popover } from '../components/overlay.js';
import { toast } from '../components/toast.js';

const categories = [['game','游戏'],['mods','模组'],['modpacks','整合包'],['shaders','光影'],['controls','操作布局']];
const sorts = [['latest','最新'],['hot','最热']];

export function renderDownload(page) {
  page.innerHTML = `
    <div class="top-options">
      <div class="segment-bar">${categories.map(([key,label]) => `<button class="${appState.downloadCategory === key ? 'active' : ''}" data-category="${key}">${label}</button>`).join('')}</div>
      <button class="pill-button sort-button" type="button">${appState.downloadSort === 'latest' ? '最新' : '最热'} ▶</button>
      <button class="pill-button search-pill" type="button">${icon('search')}<input aria-label="请输入关键词" data-hint="请输入关键词"></button>
    </div>
    <section class="scroll-area"><div class="resource-output"></div></section>`;
  page.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', async () => {
    setState({ downloadCategory: button.dataset.category });
    await loadResources();
  }));
  page.querySelector('.sort-button').addEventListener('click', event => popover(event.currentTarget, box => {
    for (const [key,label] of sorts) {
      const row = document.createElement('button');
      row.textContent = `${appState.downloadSort === key ? '✓ ' : ''}${label}`;
      row.addEventListener('click', async () => { setState({ downloadSort: key }); box.remove(); await loadResources(); });
      box.appendChild(row);
    }
  }));
  const search = page.querySelector('.search-pill');
  search.addEventListener('click', () => { search.classList.add('open'); search.querySelector('input').focus(); });
  search.querySelector('input').addEventListener('keydown', async event => { if (event.key === 'Enter') await loadResources(event.currentTarget.value); });
  renderResourceOutput(page.querySelector('.resource-output'));
}

export async function loadResources(query = '') {
  const resources = await api.resources({ category: appState.downloadCategory, sort: appState.downloadSort, q: query });
  if (appState.downloadCategory === 'game') setState({ versions: resources, resources });
  else setState({ resources });
}

function renderResourceOutput(output) {
  if (appState.downloadCategory === 'game') {
    output.className = 'resource-output version-list';
    output.innerHTML = (appState.resources.length ? appState.resources : appState.versions).slice(0, 60).map(version => `
      <article class="version-card glass-card">
        <div><div class="primary-text">${version.name || version.id}</div><div class="secondary-text">${formatDate(version.releasedAt || version.releaseTime)}</div></div>
        <div class="loader-options"><button>无</button><button>Fabric</button><button>Forge</button><button>NeoForge</button></div>
        <button class="download-button" data-install="${version.id || version.name}">下载</button>
      </article>`).join('');
  } else {
    output.className = 'resource-output resource-grid';
    output.innerHTML = appState.resources.map(resource => `
      <article class="resource-card glass-card">
        <img class="resource-icon" src="${resource.iconUrl || ''}" alt="" onerror="this.style.display='none'">
        <div><div class="primary-text">${resource.name}</div><div class="secondary-text">作者：${resource.author || 'Unknown'}</div></div>
        <div></div><button class="download-button" data-resource="${resource.id}">下载</button>
      </article>`).join('');
  }
  output.querySelectorAll('[data-install]').forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.install;
    button.textContent = '下载中';
    try { await api.install(id); toast(`${id}下载完毕`); setState({ installedVersions: [...appState.installedVersions, { versionId: id }] }); }
    catch (error) { toast(error.message, 4200); }
  }));
  output.querySelectorAll('[data-resource]').forEach(button => button.addEventListener('click', () => toast('资源任务已加入下载队列')));
}

function formatDate(value) {
  const date = value ? new Date(value) : new Date();
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}
