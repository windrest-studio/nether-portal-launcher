import { appState, selectedInstance, setState } from '../state.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { popover, sideSheet } from '../components/overlay.js';
import { toast } from '../components/toast.js';
import { escapeHtml, formatDate, formatBytes } from '../ui/sanitize.js';

const categories = [['game','游戏'],['mods','模组'],['modpacks','整合包'],['shaders','光影'],['controls','操作布局']];
const sorts = [['latest','最新'],['hot','最热']];
const sources = [['auto','自动'],['modrinth','Modrinth'],['curseforge','CurseForge']];

export function renderDownload(page) {
  page.innerHTML = `
    <div class="top-options download-options">
      <div class="segment-bar">${categories.map(([key,label]) => `<button class="${appState.downloadCategory === key ? 'active' : ''}" data-category="${key}">${label}</button>`).join('')}</div>
      <button class="pill-button sort-button" type="button">${appState.downloadSort === 'latest' ? '最新' : '最热'} ${icon('chevronDown')}</button>
      <button class="pill-button source-button" type="button">${sources.find(item => item[0] === appState.downloadSource)?.[1] || '自动'} ${icon('chevronDown')}</button>
      <button class="pill-button search-pill ${appState.downloadQuery ? 'open' : ''}" type="button">${icon('search')}<input aria-label="请输入关键词" value="${escapeHtml(appState.downloadQuery)}"></button>
    </div>
    <section class="scroll-area"><div class="resource-output"></div></section>
    <aside class="download-queue glass-card"><h3>下载队列</h3><div>${appState.downloads.slice(0, 5).map(job => `<div class="queue-row"><span>${escapeHtml(job.name)}</span><b>${job.status}</b></div>`).join('') || '<span class="secondary-text">暂无任务</span>'}</div></aside>`;
  page.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', async () => {
    setState({ downloadCategory: button.dataset.category, downloadQuery: '' });
    await loadResources();
  }));
  page.querySelector('.sort-button').addEventListener('click', event => popover(event.currentTarget, box => {
    for (const [key,label] of sorts) {
      const row = document.createElement('button');
      row.innerHTML = `${appState.downloadSort === key ? icon('check') : ''}${label}`;
      row.addEventListener('click', async () => { setState({ downloadSort: key }); box.remove(); await loadResources(); });
      box.appendChild(row);
    }
  }));
  page.querySelector('.source-button').addEventListener('click', event => popover(event.currentTarget, box => {
    for (const [key,label] of sources) {
      const row = document.createElement('button');
      row.innerHTML = `${appState.downloadSource === key ? icon('check') : ''}${label}`;
      row.addEventListener('click', async () => { setState({ downloadSource: key }); box.remove(); await loadResources(appState.downloadQuery); });
      box.appendChild(row);
    }
  }));
  const search = page.querySelector('.search-pill');
  const input = search.querySelector('input');
  search.addEventListener('click', () => { search.classList.add('open'); input.focus(); });
  input.addEventListener('keydown', async event => {
    if (event.key === 'Enter') {
      setState({ downloadQuery: event.currentTarget.value.trim() });
      await loadResources(appState.downloadQuery);
    }
  });
  input.addEventListener('blur', () => { if (!input.value.trim()) search.classList.remove('open'); });
  renderResourceOutput(page.querySelector('.resource-output'));
}

export async function loadResources(query = appState.downloadQuery) {
  const instance = selectedInstance();
  const resources = await api.resources({
    category: appState.downloadCategory,
    sort: appState.downloadSort,
    q: query,
    source: appState.downloadSource,
    version: instance?.versionId || appState.selectedVersionId || '',
    loader: instance?.loader || ''
  });
  if (appState.downloadCategory === 'game') setState({ versions: resources, resources, downloadQuery: query });
  else setState({ resources, downloadQuery: query });
}

function renderResourceOutput(output) {
  if (appState.downloadCategory === 'game') {
    output.className = 'resource-output version-list';
    output.innerHTML = (appState.resources.length ? appState.resources : appState.versions).slice(0, 72).map(version => `
      <article class="version-card glass-card">
        <div><div class="primary-text">${escapeHtml(version.name || version.id)}</div><div class="secondary-text">${formatDate(version.releasedAt || version.releaseTime)} · ${escapeHtml(version.type || '')}</div></div>
        <div class="loader-options"><button>无</button><button>Fabric</button><button>Forge</button><button>NeoForge</button><button>Quilt</button></div>
        <button class="download-button" data-install="${escapeHtml(version.id || version.name)}">下载</button>
      </article>`).join('');
  } else {
    output.className = 'resource-output resource-grid';
    output.innerHTML = appState.resources.map(resource => `
      <article class="resource-card glass-card" data-resource-card="${escapeHtml(resource.id)}" data-source="${escapeHtml(resource.source)}">
        <img class="resource-icon" src="${escapeHtml(resource.iconUrl || '')}" alt="" onerror="this.style.display='none'">
        <div><div class="primary-text">${escapeHtml(resource.name)}</div><div class="secondary-text">作者：${escapeHtml(resource.author || 'Unknown')} · ${escapeHtml(resource.source)}</div><p>${escapeHtml(resource.description || '')}</p></div>
        <div class="resource-stats"><span>${formatBytes(resource.downloads || 0)} downloads</span><span>${formatDate(resource.updatedAt)}</span></div><button class="download-button" data-resource="${escapeHtml(resource.id)}" data-source="${escapeHtml(resource.source)}">下载</button>
      </article>`).join('');
  }
  output.querySelectorAll('[data-install]').forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.install;
    button.textContent = '下载中';
    try {
      await api.install(id);
      toast(`${id}下载完毕`);
      setState({ installedVersions: [...appState.installedVersions.filter(item => item.versionId !== id), { versionId: id }] });
    } catch (error) {
      toast(error.message, 4200);
    } finally {
      button.textContent = '下载';
    }
  }));
  output.querySelectorAll('[data-resource-card]').forEach(card => card.addEventListener('click', event => {
    if (event.target.closest('button')) return;
    showResourceDetails(card.dataset.resourceCard, card.dataset.source);
  }));
  output.querySelectorAll('[data-resource]').forEach(button => button.addEventListener('click', async () => installResource(button)));
}

async function installResource(button) {
  const id = button.dataset.resource;
  const source = button.dataset.source;
  const instance = selectedInstance();
  button.disabled = true;
  button.textContent = '下载中';
  try {
    const result = await api.installResource({ source, id, category: appState.downloadCategory, gameVersion: instance?.versionId || appState.selectedVersionId || '', loader: instance?.loader || '', instanceDirectory: instance?.directory || '' });
    const downloads = await api.downloads();
    setState({ downloads, content: [result.record, ...appState.content] });
    toast(`${result.record.name}下载完毕`);
  } catch (error) {
    toast(error.message, 5200);
  } finally {
    button.disabled = false;
    button.textContent = '下载';
  }
}

async function showResourceDetails(id, source) {
  sideSheet(async sheet => {
    sheet.innerHTML = `<header class="dialog-header"><strong>资源详情</strong></header><div class="loading-line">正在加载...</div>`;
    try {
      const detail = await api.resourceDetails({ id, source, category: appState.downloadCategory });
      sheet.innerHTML = `<header class="dialog-header"><strong>${escapeHtml(detail.name)}</strong></header><p>${escapeHtml(detail.description || '')}</p><div class="settings-detail-grid"><div class="setting-card"><h3>来源</h3><p>${escapeHtml(detail.source)}</p></div><div class="setting-card"><h3>下载量</h3><p>${formatBytes(detail.downloads || 0)}</p></div><div class="setting-card"><h3>兼容版本</h3><p>${escapeHtml((detail.versions || []).slice(0, 6).flatMap(version => version.gameVersions || []).slice(0, 12).join(', '))}</p></div></div><button class="pill-button primary" data-install>${icon('download')}下载</button>`;
      sheet.querySelector('[data-install]').addEventListener('click', async event => installResource(event.currentTarget));
      sheet.querySelector('[data-install]').dataset.resource = id;
      sheet.querySelector('[data-install]').dataset.source = source;
    } catch (error) {
      sheet.querySelector('.loading-line').textContent = error.message;
    }
  });
}
