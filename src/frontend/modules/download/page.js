import { api } from '../../api.js';
import { appState, selectedInstance, setState } from '../../state.js';
import { icon, loaderLogoUrl } from '../../icons.js';
import { popover } from '../../components/overlay.js';
import { toast } from '../../components/toast.js';
import { escapeHtml, setFieldHint } from '../../ui/sanitize.js';

const CATEGORIES = [
  ['game', '游戏'],
  ['mods', '模组'],
  ['modpacks', '整合包'],
  ['shaders', '光影'],
  ['controls', '操作布局']
];

const SORTS = [
  ['latest', '最新'],
  ['hot', '最热']
];

const LOADERS = [
  ['none', '无'],
  ['fabric', 'Fabric'],
  ['forge', 'Forge'],
  ['neoforge', 'NeoForge']
];

const loaderMetaCache = new Map();
const metaQueue = [];
let metaActive = 0;
let gameLimit = 60;

export function renderDownload(page) {
  page.innerHTML = `
    <div class="download-page">
      <div class="download-toolbar">
        <div class="segments" data-role="segments">
          <span class="segment-thumb" data-role="segment-thumb"></span>
          ${CATEGORIES.map(([key, label]) => `<button class="segment" type="button" data-category="${key}">${label}</button>`).join('')}
        </div>
        <button class="sort-control" type="button" data-role="sort" aria-haspopup="menu">
          <span data-role="sort-label">最新</span>
          <span class="sort-caret">${icon('triangle')}</span>
        </button>
        <div class="search-control" data-role="search">
          <button class="search-toggle" type="button" data-role="search-toggle" aria-label="搜索">${icon('search')}</button>
          <input class="search-input" type="search" data-hint="请输入关键词" data-role="search-input" aria-label="搜索资源">
        </div>
      </div>
      <div class="download-body" data-role="body"></div>
    </div>`;

  const segments = page.querySelector('[data-role="segments"]');
  const thumb = page.querySelector('[data-role="segment-thumb"]');
  const moveThumb = () => {
    const active = segments.querySelector('.segment.is-active');
    if (!active) return;
    thumb.style.width = `${active.offsetWidth}px`;
    thumb.style.transform = `translateX(${active.offsetLeft}px)`;
  };

  const paintCategory = () => {
    for (const button of segments.querySelectorAll('.segment')) {
      button.classList.toggle('is-active', button.dataset.category === appState.downloadCategory);
    }
    requestAnimationFrame(moveThumb);
  };

  for (const button of segments.querySelectorAll('.segment')) {
    button.addEventListener('click', () => {
      if (button.dataset.category === appState.downloadCategory) return;
      setState({ downloadCategory: button.dataset.category, downloadQuery: '' });
      page.querySelector('[data-role="search-input"]').value = '';
      paintCategory();
      loadResources().catch(error => toast(error.message, 4000));
    });
  }

  const sort = page.querySelector('[data-role="sort"]');
  sort.addEventListener('click', () => {
    sort.classList.add('is-open');
    popover(sort, (box, close) => {
      box.classList.add('sort-menu');
      for (const [value, label] of SORTS) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'menu-item';
        item.innerHTML = `<span>${label}</span>${appState.downloadSort === value ? `<span class="menu-check">${icon('check')}</span>` : ''}`;
        item.addEventListener('click', () => {
          close();
          if (appState.downloadSort === value) return;
          setState({ downloadSort: value });
          page.querySelector('[data-role="sort-label"]').textContent = label;
          loadResources().catch(error => toast(error.message, 4000));
        });
        box.appendChild(item);
      }
    }, { placement: 'bottom-start' });
  });
  document.addEventListener('pointerdown', event => {
    if (!event.target.closest('[data-role="sort"]')) sort.classList.remove('is-open');
  });

  setFieldHint(page.querySelector('[data-role="search-input"]'), '请输入关键词');
  const search = page.querySelector('[data-role="search"]');
  const searchToggle = page.querySelector('[data-role="search-toggle"]');
  const searchInput = page.querySelector('[data-role="search-input"]');
  const closeSearch = () => {
    if (searchInput.value.trim()) return;
    search.classList.remove('is-open');
  };
  searchToggle.addEventListener('click', () => {
    if (!search.classList.contains('is-open')) {
      search.classList.add('is-open');
      setTimeout(() => searchInput.focus(), 240);
    } else {
      searchInput.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!search.contains(event.target)) closeSearch();
  });
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      setState({ downloadQuery: searchInput.value.trim() });
      loadResources().catch(error => toast(error.message, 4000));
    }
    if (event.key === 'Escape') {
      searchInput.value = '';
      setState({ downloadQuery: '' });
      closeSearch();
      loadResources().catch(error => toast(error.message, 4000));
    }
  });

  page.querySelector('[data-role="sort-label"]').textContent = SORTS.find(([value]) => value === appState.downloadSort)?.[1] || '最新';
  paintCategory();
  loadResources().catch(error => toast(error.message, 4000));
}

/* ------------------------------ 游戏版本 ------------------------------ */

function paintGames(body) {
  const versions = [...(appState.versions || [])];
  if (!versions.length) {
    body.innerHTML = '<div class="empty-state">没有可用的游戏版本，请检查网络后重试。</div>';
    return;
  }
  const sorted = appState.downloadSort === 'hot'
    ? versions.sort((a, b) => (a.type === 'release' ? 1 : 0) - (b.type === 'release' ? 1 : 0) || String(b.releaseTime).localeCompare(String(a.releaseTime)))
    : versions.sort((a, b) => String(b.releaseTime).localeCompare(String(a.releaseTime)));

  const visible = sorted.slice(0, gameLimit);
  const list = document.createElement('div');
  list.className = 'game-list';
  for (const version of visible) {
    const card = document.createElement('article');
    card.className = 'game-card';
    card.dataset.version = version.id;
    const date = new Date(version.releaseTime);
    const installed = appState.installedVersions.some(item => item.versionId === version.id);
    card.innerHTML = `
      <div class="game-main">
        <span class="game-version">${escapeHtml(String(version.id).replace(/^v/i, ''))}</span>
        <span class="game-date">${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日</span>
      </div>
      <div class="loader-group">
        ${LOADERS.map(([key, label]) => {
          const logo = loaderLogoUrl(key);
          const logoHtml = logo ? `<img class="loader-logo" src="${logo}" alt="">` : '';
          return `<button class="loader-pill ${key === 'none' ? 'is-selected' : ''}" type="button" data-loader="${key}">${logoHtml}<span>${label}</span></button>`;
        }).join('')}
      </div>
      <button class="download-pill ${installed ? 'is-installed' : ''}" type="button" data-role="download">
        <span class="progress-fill"></span>
        <span class="download-label">${installed ? '已安装' : '下载'}</span>
      </button>`;
    list.appendChild(card);
    wireGameCard(card, version);
  }
  body.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'download-table-head';
  head.innerHTML = '<span>游戏版本</span><span>加载器</span><span>操作</span>';
  body.appendChild(head);
  body.appendChild(list);
  for (const card of [...list.children].slice(0, 4)) {
    const versionId = card.dataset.version;
    if (!versionId) continue;
    queueLoaderMeta(versionId).then(meta => markCompatibility(card, meta)).catch(() => {});
  }
  if (sorted.length > visible.length) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'load-more';
    more.textContent = `加载更多版本（剩余 ${sorted.length - visible.length} 个）`;
    more.addEventListener('click', () => {
      gameLimit += 60;
      paintGames(body);
    });
    body.appendChild(more);
  }
}

function wireGameCard(card, version) {
  const group = card.querySelector('.loader-group');
  const downloadButton = card.querySelector('[data-role="download"]');
  let selectedLoader = 'none';
  let selectedLoaderVersion = '';

  group.addEventListener('click', async event => {
    const pill = event.target.closest('.loader-pill');
    if (!pill || pill.classList.contains('is-disabled')) return;
    selectedLoader = pill.dataset.loader;
    for (const node of group.querySelectorAll('.loader-pill')) node.classList.toggle('is-selected', node === pill);
    if (selectedLoader === 'none') {
      selectedLoaderVersion = '';
      return;
    }
    const meta = await queueLoaderMeta(version.id);
    openLoaderVersions(pill, selectedLoader, meta, build => {
      selectedLoaderVersion = build;
      toast(`已选择 ${pill.textContent} ${build}`);
    });
  });

  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    queueLoaderMeta(version.id).then(meta => markCompatibility(card, meta)).catch(() => {});
  }, { root: document.querySelector('.download-body'), rootMargin: '120px' });
  observer.observe(card);

  downloadButton.addEventListener('click', async () => {
    if (downloadButton.classList.contains('is-progress')) return;
    if (downloadButton.classList.contains('is-installed')) return;
    const label = selectedLoader === 'none' ? version.id : `${version.id} · ${selectedLoader}${selectedLoaderVersion ? ` ${selectedLoaderVersion}` : ''}`;
    downloadButton.classList.add('is-progress');
    const fill = downloadButton.querySelector('.progress-fill');
    const text = downloadButton.querySelector('.download-label');
    const startedAt = new Date().toISOString();
    const timer = setInterval(async () => {
      try {
        const jobs = await api.downloads();
        const active = jobs.filter(job => job.createdAt >= startedAt && ['queued', 'downloading'].includes(job.status));
        const progress = aggregateProgress(active);
        fill.style.width = `${progress}%`;
        text.textContent = `${progress}%`;
      } catch {
        /* 忽略轮询错误 */
      }
    }, 600);
    try {
      const result = await api.install(version.id);
      const preview = Boolean(result?.preview);
      fill.style.width = '100%';
      text.textContent = preview ? '已下载' : '已安装';
      downloadButton.classList.remove('is-progress');
      downloadButton.classList.add('is-installed');
      setState({ installedVersions: [...appState.installedVersions, { versionId: version.id, installedAt: new Date().toISOString() }] });
      toast(preview ? `${version.id} 客户端已保存到浏览器下载` : `${version.id}下载完毕`);
      if (selectedLoader !== 'none') setTimeout(() => toast(`${selectedLoader} 加载器安装尚未接入，当前仅安装原版文件`, 5200), 260);
    } catch (error) {
      downloadButton.classList.remove('is-progress');
      fill.style.width = '0%';
      text.textContent = '下载';
      toast(error.message, 5000);
    } finally {
      clearInterval(timer);
    }
  });
}

function aggregateProgress(jobs) {
  if (!jobs.length) return 0;
  const total = jobs.reduce((sum, job) => sum + Number(job.totalBytes || 0), 0);
  if (total > 0) {
    const received = jobs.reduce((sum, job) => sum + Number(job.receivedBytes || 0), 0);
    return Math.min(99, Math.round((received / total) * 100));
  }
  return Math.min(99, Math.round(jobs.reduce((sum, job) => sum + Number(job.progress || 0), 0) / jobs.length));
}

function queueLoaderMeta(versionId) {
  if (loaderMetaCache.has(versionId)) return loaderMetaCache.get(versionId);
  const promise = new Promise((resolve, reject) => {
    metaQueue.push({ versionId, resolve, reject });
    pumpMetaQueue();
  });
  loaderMetaCache.set(versionId, promise);
  return promise;
}

function pumpMetaQueue() {
  while (metaActive < 2 && metaQueue.length) {
    const job = metaQueue.shift();
    metaActive += 1;
    api.loaders(job.versionId)
      .then(job.resolve, error => {
        loaderMetaCache.delete(job.versionId);
        job.reject(error);
      })
      .finally(() => {
        metaActive -= 1;
        pumpMetaQueue();
      });
  }
}

function markCompatibility(card, meta) {
  const group = card.querySelector('.loader-group');
  if (!group) return;
  for (const pill of group.querySelectorAll('.loader-pill')) {
    const key = pill.dataset.loader;
    if (key === 'none') continue;
    if (!loaderAvailable(meta, key)) {
      pill.classList.add('is-disabled');
      pill.setAttribute('aria-disabled', 'true');
    }
  }
}

function loaderAvailable(meta, key) {
  if (!meta) return false;
  if (key === 'fabric') return Array.isArray(meta.fabric) && meta.fabric.length > 0;
  if (key === 'quilt') return Array.isArray(meta.quilt) && meta.quilt.length > 0;
  if (key === 'forge') return Array.isArray(meta.forge) ? meta.forge.length > 0 : Boolean(meta.forge);
  if (key === 'neoforge') return Array.isArray(meta.neoforge) ? meta.neoforge.length > 0 : Boolean(meta.neoforge);
  return false;
}

function openLoaderVersions(anchor, loader, meta, onPick) {
  const builds = [];
  if (loader === 'fabric' && Array.isArray(meta.fabric)) {
    for (const entry of meta.fabric.slice(0, 12)) builds.push({ label: `Fabric ${entry.loader?.version || ''}`, value: entry.loader?.version || '' });
  }
  if (loader === 'quilt' && Array.isArray(meta.quilt)) {
    for (const entry of meta.quilt.slice(0, 12)) builds.push({ label: `Quilt ${entry.loader?.version || ''}`, value: entry.loader?.version || '' });
  }
  if (loader === 'forge' && meta.forge) {
    for (const build of Array.isArray(meta.forge) ? meta.forge : [meta.forge]) builds.push({ label: `Forge ${build}`, value: build });
  }
  if (loader === 'neoforge' && meta.neoforge) {
    for (const build of Array.isArray(meta.neoforge) ? meta.neoforge : [meta.neoforge]) builds.push({ label: `NeoForge ${build}`, value: build });
  }

  popover(anchor, (box, close) => {
    box.classList.add('loader-version-panel');
    const head = document.createElement('div');
    head.className = 'version-panel-head';
    head.textContent = '选择加载器版本';
    box.appendChild(head);
    if (!builds.length) {
      const empty = document.createElement('div');
      empty.className = 'menu-item';
      empty.textContent = '该版本没有可用的加载器构建';
      box.appendChild(empty);
      return;
    }
    for (const build of builds) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'menu-item';
      item.innerHTML = `<span>${escapeHtml(build.label)}</span>`;
      item.addEventListener('click', () => {
        onPick(build.value);
        close();
      });
      box.appendChild(item);
    }
  }, { placement: 'bottom-end' });
}

/* ------------------------------ 资源 ------------------------------ */

export async function loadResources() {
  const page = document.querySelector('.page[data-page="download"]');
  if (!page) return;
  const body = page.querySelector('[data-role="body"]');
  if (!body) return;

  if (appState.downloadCategory === 'game') {
    if (!appState.versions.length) {
      try {
        appState.versions = await api.versions(false);
      } catch (error) {
        body.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
        return;
      }
    }
    paintGames(body);
    return;
  }

  body.innerHTML = '<div class="empty-state">正在加载资源…</div>';
  try {
    const resources = await api.resources({
      category: appState.downloadCategory,
      sort: appState.downloadSort === 'hot' ? 'hot' : 'latest',
      q: appState.downloadQuery || ''
    });
    appState.resources = resources;
    if (!resources.length) {
      body.innerHTML = '<div class="empty-state">没有找到相关资源。</div>';
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'resource-grid';
    for (const resource of resources) {
      const card = document.createElement('article');
      card.className = 'resource-card';
      const iconUrl = resource.iconUrl || '/assets/icons/blocks/grass.png';
      card.innerHTML = `
        <div class="resource-head">
          <img class="resource-icon" src="${escapeHtml(iconUrl)}" alt="">
          <div class="resource-titles">
            <div class="resource-name">${escapeHtml(resource.name)}</div>
            <div class="resource-author">作者：${escapeHtml(resource.author || '未知')}</div>
          </div>
        </div>
        <div class="resource-desc">${escapeHtml(resource.description || '')}</div>
        <div class="resource-foot">
          <span class="resource-meta">${formatDownloads(resource.downloads)}</span>
          <button class="resource-download" type="button">
            <span class="progress-fill"></span>
            <span class="download-label">下载</span>
          </button>
        </div>`;
      const iconImage = card.querySelector('.resource-icon');
      iconImage.addEventListener('error', () => {
        iconImage.src = '/assets/icons/blocks/grass.png';
      });
      grid.appendChild(card);
      wireResourceCard(card, resource);
    }
    body.innerHTML = '';
    body.appendChild(grid);
  } catch (error) {
    body.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

function wireResourceCard(card, resource) {
  const button = card.querySelector('.resource-download');
  const fill = button.querySelector('.progress-fill');
  const label = button.querySelector('.download-label');
  let running = false;
  let cancelled = false;
  const activeJobIds = new Set();

  button.addEventListener('click', async () => {
    if (running) {
      cancelled = true;
      button.setAttribute('aria-busy', 'true');
      for (const id of activeJobIds) await api.downloadAction({ action: 'cancel', id }).catch(() => {});
      return;
    }
    if (button.classList.contains('is-done')) return;
    running = true;
    cancelled = false;
    activeJobIds.clear();
    button.classList.add('is-progress');
    button.setAttribute('aria-busy', 'true');
    fill.style.width = '0%';
    label.textContent = '0%';
    let beforeIds = new Set();
    try {
      const existing = await api.downloads();
      beforeIds = new Set(existing.map(job => job.id));
    } catch {
      /* 忽略下载列表读取失败 */
    }
    const instance = selectedInstance();
    const category = resource.category || appState.downloadCategory;
    const timer = setInterval(async () => {
      try {
        const jobs = await api.downloads();
        const fresh = jobs.filter(job => !beforeIds.has(job.id));
        const mine = fresh.filter(job => job.type === category || job.name === resource.name);
        for (const job of mine) if (['queued', 'downloading'].includes(job.status)) activeJobIds.add(job.id);
        const active = mine.filter(job => ['queued', 'downloading'].includes(job.status));
        const progress = aggregateProgress(active.length ? active : mine);
        fill.style.width = `${progress}%`;
        label.textContent = `${progress}%`;
        button.setAttribute('aria-label', `${resource.name} 下载进度 ${progress}%，点击取消`);
      } catch {
        /* 忽略轮询错误 */
      }
    }, 300);
    try {
      const result = await api.installResource({
        source: resource.source,
        id: resource.id,
        category,
        instanceDirectory: instance?.directory || ''
      });
      fill.style.width = '100%';
      label.textContent = '已下载';
      button.classList.remove('is-progress');
      button.classList.add('is-done');
      button.setAttribute('aria-busy', 'false');
      toast(result?.preview ? `${resource.name} 已保存到浏览器下载` : `${resource.name}下载完毕`);
    } catch (error) {
      button.classList.remove('is-progress');
      button.removeAttribute('aria-busy');
      fill.style.width = '0%';
      label.textContent = '下载';
      button.removeAttribute('aria-label');
      toast(cancelled ? '已取消下载' : error.message, 5000);
    } finally {
      running = false;
      clearInterval(timer);
    }
  });
}

function formatDownloads(value) {
  const number = Number(value || 0);
  if (number >= 1000000) return `${(number / 1000000).toFixed(1)}M 次下载`;
  if (number >= 1000) return `${(number / 1000).toFixed(1)}K 次下载`;
  return `${number} 次下载`;
}

export const onEnter = loadResources;
export const render = renderDownload;
