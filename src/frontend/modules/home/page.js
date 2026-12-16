import { icon } from '../../icons.js';
import { appState, selectedAccount, selectedInstance, setState } from '../../state.js';
import { popover, modal } from '../../components/overlay.js';
import { toast } from '../../components/toast.js';
import { api } from '../../api.js';
import { escapeHtml } from '../../ui/sanitize.js';
import { showLaunchDetails } from '../../components/taskDetails.js';
import { skinTextureUrl } from '../../ui/skinHead.js';
import { createSkinViewer } from '../../ui/skinViewer.js';

const STORAGE_KEY = 'npl.home.widget.v2';
const LOADER_LABELS = { none: '原版', fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt', optifine: 'OptiFine' };

let clockCleanup = null;
let skinCleanup = null;
let widgetState = loadWidgetState();

function loadWidgetState() {
  const base = { visible: true, background: 'blend', opacity: 52, display: 'both', x: null, y: null };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {
    return base;
  }
}

function saveWidgetState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(widgetState));
  } catch {
    /* 本地存储可能不可用 */
  }
}

function clockText() {
  const now = new Date();
  return {
    time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    date: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`
  };
}

function clockMarkup(time) {
  const [hours, minutes] = String(time).split(':');
  return `<span class="clock-face"><span data-clock="hh">${hours}</span><span class="clock-colon" aria-hidden="true"><i></i><i></i></span><span data-clock="mm">${minutes}</span></span>`;
}

function currentVersion() {
  const instance = selectedInstance();
  if (instance) return { versionId: instance.versionId, name: instance.name || instance.versionId, loader: instance.loader || 'none', instanceId: instance.id };
  const versionId = appState.selectedVersionId || appState.installedVersions[0]?.versionId || '';
  if (!versionId) return null;
  const installed = appState.installedVersions.find(item => (item.versionId || item.id) === versionId);
  return { versionId, name: versionId, loader: installed?.loader || 'none', instanceId: '' };
}

function versionEntries() {
  if (appState.instances.instances.length) {
    return appState.instances.instances.map(instance => ({
      key: instance.id,
      versionId: instance.versionId,
      name: instance.name || instance.versionId,
      loader: instance.loader || 'none',
      instanceId: instance.id
    }));
  }
  return appState.installedVersions.map(item => ({
    key: item.versionId || item.id,
    versionId: item.versionId || item.id,
    name: item.versionId || item.id,
    loader: item.loader || 'none',
    instanceId: ''
  }));
}

export function renderHome(page) {
  if (skinCleanup) skinCleanup();
  const account = selectedAccount();
  const version = currentVersion();
  const ready = Boolean(version && account);

  page.innerHTML = `
    <div class="home-page">
      <section class="player-skin" aria-label="当前玩家皮肤">
        <canvas class="skin-canvas" data-role="skin-canvas" aria-label="3D 玩家皮肤，拖动可旋转"></canvas>
      </section>
      <button class="launch-button ${ready ? '' : 'is-empty'}" type="button" data-role="launch">
        <span class="launch-title">启动游戏</span>
        <span class="launch-version">${escapeHtml(version ? version.name : '请选择版本')}</span>
      </button>
      <section class="home-widget ${widgetState.background === 'blend' ? 'is-blended' : ''}" data-role="widget" aria-label="时间组件">
        <div class="clock-time" data-role="clock">${clockMarkup(clockText().time)}</div>
        <div class="clock-date"></div>
      </section>
      <button class="home-fab" type="button" data-role="add-widget" aria-label="添加组件">${icon('plus')}</button>
    </div>`;

  const skinCanvas = page.querySelector('[data-role="skin-canvas"]');
  const settings = appState.settings?.user || appState.settings || {};
  try {
    const viewer = createSkinViewer(skinCanvas, {
      textureUrl: skinTextureUrl(account),
      model: account?.model || settings.account?.skinModel || 'steve',
      onError: message => {
        if (skinCanvas.isConnected) {
          const note = document.createElement('p');
          note.className = 'skin-unavailable';
          note.textContent = message;
          skinCanvas.replaceWith(note);
        }
        if (skinCleanup) skinCleanup();
      }
    });
    skinCleanup = () => {
      viewer.dispose();
      skinCleanup = null;
    };
  } catch (error) {
    const note = document.createElement('p');
    note.className = 'skin-unavailable';
    note.textContent = error.message;
    skinCanvas.replaceWith(note);
  }

  const launch = page.querySelector('[data-role="launch"]');
  let pressTimer = 0;
  let longPressed = false;

  launch.addEventListener('pointerdown', () => {
    longPressed = false;
    clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      longPressed = true;
      showVersions(launch);
    }, 480);
  });
  for (const event of ['pointerup', 'pointerleave', 'pointercancel']) launch.addEventListener(event, () => clearTimeout(pressTimer));
  launch.addEventListener('click', () => {
    if (longPressed) {
      longPressed = false;
      return;
    }
    if (!version) {
      showVersions(launch);
      return;
    }
    if (!account) {
      toast('请选择账号');
      return;
    }
    showLaunchDetails({ versionId: version.versionId, instanceId: version.instanceId || '' });
  });
  launch.addEventListener('contextmenu', event => {
    event.preventDefault();
    showVersions(launch);
  });

  page.querySelector('[data-role="add-widget"]').addEventListener('click', event => showWidgetPicker(event.currentTarget));
  setupClock(page.querySelector('[data-role="widget"]'));
}


function showVersions(anchor) {
  popover(anchor, (box, close) => {
    const head = document.createElement('div');
    head.className = 'version-panel-head';
    head.textContent = '切换游戏版本';
    box.appendChild(head);

    const entries = versionEntries();
    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'menu-item';
      empty.textContent = '还没有安装的游戏版本';
      box.appendChild(empty);
    }

    for (const entry of entries) {
      const selected = entry.instanceId ? entry.instanceId === appState.instances.selectedInstanceId : entry.versionId === appState.selectedVersionId;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `version-item ${selected ? 'is-selected' : ''}`;
      row.innerHTML = `
        <span class="version-icon">${icon('grass')}</span>
        <span class="version-meta">
          <span class="version-name">${escapeHtml(entry.name)}</span>
          <span class="version-loader">${escapeHtml(LOADER_LABELS[entry.loader] || entry.loader || '原版')}</span>
        </span>
        ${selected ? `<span class="version-check">${icon('check')}</span>` : ''}`;
      row.addEventListener('click', async () => {
        try {
          if (entry.instanceId) {
            const instances = await api.instanceAction({ action: 'select', id: entry.instanceId });
            setState({ instances, selectedVersionId: entry.versionId });
          } else {
            setState({ selectedVersionId: entry.versionId });
          }
          close();
        } catch (error) {
          toast(error.message, 4000);
        }
      });
      box.appendChild(row);
    }

    const footer = document.createElement('div');
    footer.className = 'version-panel-footer';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'version-item version-add';
    add.innerHTML = `<span class="version-icon">${icon('plus')}</span><span class="version-meta"><span class="version-name">添加游戏版本</span></span>`;
    add.addEventListener('click', () => {
      close();
      setState({ activeTab: 'download' });
    });
    footer.appendChild(add);
    box.appendChild(footer);
  }, { placement: 'top-start', className: 'version-panel' });
}

/* ------------------------------ 时钟小组件 ------------------------------ */

function applyWidgetLook(widget) {
  if (!widget) return;
  const mode = widgetState.background;
  widget.classList.toggle('is-blended', mode === 'blend');
  widget.classList.toggle('is-glass', mode === 'glass');
  widget.classList.toggle('is-solid', mode === 'solid');
  widget.style.background = '';
  if (mode === 'glass') widget.style.background = `rgba(255,255,255,${((100 - widgetState.opacity) / 100) * 0.42})`;
  else if (mode === 'solid') widget.style.background = `rgba(255,255,255,${((100 - widgetState.opacity) / 100) * 0.9 + 0.1})`;
  widget.querySelector('.clock-date').hidden = widgetState.display === 'time';
  widget.querySelector('.clock-time').hidden = widgetState.display === 'date';
  widget.classList.toggle('is-hidden', !widgetState.visible);
}

function setupClock(widget) {
  if (clockCleanup) clockCleanup();
  const tick = () => {
    if (!widget.isConnected) return;
    const value = clockText();
    const face = widget.querySelector('.clock-face');
    if (face) {
      const [hours, minutes] = value.time.split(':');
      face.querySelector('[data-clock="hh"]').textContent = hours;
      face.querySelector('[data-clock="mm"]').textContent = minutes;
    }
    widget.querySelector('.clock-date').textContent = value.date;
  };
  let timer = 0;
  const schedule = () => {
    clearTimeout(timer);
    const now = Date.now();
    // 对齐到下一分钟，只在分钟边界刷新，避免每秒重排。
    timer = setTimeout(() => {
      if (!widget.isConnected) {
        clearTimeout(timer);
        return;
      }
      tick();
      schedule();
    }, Math.max(400, 60000 - (now % 60000) + 40));
  };
  const resync = () => {
    if (document.visibilityState !== 'visible') return;
    tick();
    schedule();
  };
  document.addEventListener('visibilitychange', resync);
  clockCleanup = () => {
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', resync);
    clockCleanup = null;
  };
  tick();
  schedule();

  applyWidgetLook(widget);
  if (widgetState.x !== null && widgetState.y !== null) {
    widget.style.left = `${widgetState.x}px`;
    widget.style.top = `${widgetState.y}px`;
    widget.style.transform = 'translate(-50%, -50%)';
  }

  let pressTimer = 0;
  let dragging = false;
  let moved = false;
  let start = null;

  const onPointerMove = event => {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!dragging && Math.hypot(dx, dy) < 5) return;
    if (!dragging) {
      dragging = true;
      clearTimeout(pressTimer);
      document.querySelectorAll('.popover,.modal-backdrop').forEach(node => node.remove());
      widget.style.cursor = 'grabbing';
    }
    moved = true;
    placeWidget(widget, start.left + dx, start.top + dy);
  };

  const onPointerUp = () => {
    clearTimeout(pressTimer);
    if (start && !moved && !dragging) openWidgetMenu(widget, start.x, start.y);
    start = null;
    dragging = false;
    widget.style.cursor = 'grab';
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    if (moved) {
      widgetState.x = widget.offsetLeft;
      widgetState.y = widget.offsetTop;
      saveWidgetState();
    }
  };

  widget.addEventListener('pointerdown', event => {
    if (event.button !== undefined && event.button !== 0) return;
    moved = false;
    dragging = false;
    start = { x: event.clientX, y: event.clientY, left: widget.offsetLeft, top: widget.offsetTop };
    pressTimer = window.setTimeout(() => openWidgetMenu(widget, event.clientX, event.clientY), 480);
    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
  });
  widget.addEventListener('contextmenu', event => {
    event.preventDefault();
    openWidgetMenu(widget, event.clientX, event.clientY);
  });
}

function placeWidget(widget, left, top) {
  const parent = widget.parentElement.getBoundingClientRect();
  const rect = widget.getBoundingClientRect();
  const halfW = rect.width / 2;
  const halfH = rect.height / 2;
  const nextLeft = Math.min(parent.width - halfW, Math.max(halfW, left));
  const nextTop = Math.min(parent.height - halfH, Math.max(halfH, top));

  const reserved = [
    widget.parentElement.querySelector('[data-role="launch"]'),
    widget.parentElement.querySelector('.player-skin'),
    widget.parentElement.querySelector('[data-role="add-widget"]')
  ].filter(Boolean).map(node => node.getBoundingClientRect());

  const box = { left: nextLeft - halfW, right: nextLeft + halfW, top: nextTop - halfH, bottom: nextTop + halfH };
  const hits = reserved.some(r => box.right > r.left - 8 && box.left < r.right + 8 && box.bottom > r.top - 8 && box.top < r.bottom + 8);
  if (hits) return;

  widget.style.left = `${nextLeft}px`;
  widget.style.top = `${nextTop}px`;
  widget.style.transform = 'translate(-50%, -50%)';
}

function openWidgetMenu(widget, x, y) {
  popover({ rect: { left: x, top: y, right: x, bottom: y, width: 0, height: 0 } }, (box, close) => {
    box.classList.add('widget-menu');
    const personalize = document.createElement('button');
    personalize.type = 'button';
    personalize.className = 'menu-item';
    personalize.textContent = '个性化';
    personalize.addEventListener('click', () => {
      close();
      openPersonalize(widget);
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'menu-item';
    remove.textContent = '移除';
    remove.addEventListener('click', () => {
      close();
      widgetState.visible = false;
      saveWidgetState();
      widget.classList.add('is-hidden');
    });
    box.append(personalize, remove);
  }, { placement: 'bottom-start' });
}

function openPersonalize(widget) {
  modal((panel, close) => {
    panel.innerHTML = `
      <header class="modal-head">
        <span class="modal-title">时间组件</span>
        <button class="modal-close" type="button" data-close aria-label="关闭">${icon('close')}</button>
      </header>
      <div class="personalize-grid">
        <div class="widget-preview-card" data-preview>
          <div class="preview-widget" data-preview-widget>
            <div class="clock-time">${clockMarkup(clockText().time)}</div>
            <div class="clock-date">${escapeHtml(clockText().date)}</div>
          </div>
        </div>
        <div class="personalize-form">
          <div class="form-row">
            <span class="form-label">组件背景</span>
            <select class="select-control" data-bg>
              <option value="blend">壁纸融合</option>
              <option value="glass">玻璃</option>
              <option value="solid">纯色</option>
              <option value="none">无</option>
            </select>
          </div>
          <div class="form-row">
            <span class="form-label">背景透明度<span class="form-hint">越往右越透明</span></span>
            <input type="range" min="0" max="100" value="${widgetState.opacity}" data-opacity>
          </div>
          <div class="form-row">
            <span class="form-label">展示设置</span>
            <select class="select-control" data-display>
              <option value="both">时间和日期</option>
              <option value="time">仅时间</option>
              <option value="date">仅日期</option>
            </select>
          </div>
        </div>
      </div>`;

    const preview = panel.querySelector('[data-preview]');
    const previewWidget = panel.querySelector('[data-preview-widget]');
    const bg = panel.querySelector('[data-bg]');
    const opacity = panel.querySelector('[data-opacity]');
    const display = panel.querySelector('[data-display]');
    bg.value = widgetState.background;
    display.value = widgetState.display;

    const paint = () => {
      const mode = widgetState.background;
      const solid = mode === 'solid';
      const alpha = solid ? 0.94 - (widgetState.opacity / 100) * 0.5 : 0.28 - (widgetState.opacity / 100) * 0.22;
      previewWidget.classList.toggle('is-blended', mode === 'blend');
      previewWidget.style.background = mode === 'blend' || mode === 'none' ? 'transparent' : `rgba(255,255,255,${Math.max(0, alpha)})`;
      previewWidget.style.boxShadow = mode === 'blend' ? 'none' : mode === 'none' ? 'inset 0 0 0 1px rgba(255,255,255,.7)' : '0 8px 24px rgba(15,23,42,.16)';
      previewWidget.style.color = solid && widgetState.opacity < 70 ? '#14181c' : '#ffffff';
      preview.querySelector('.clock-date').hidden = widgetState.display === 'time';
      preview.querySelector('.clock-time').hidden = widgetState.display === 'date';
      opacity.disabled = mode === 'blend' || mode === 'none';
      applyWidgetLook(widget);
    };

    bg.addEventListener('change', () => { widgetState.background = bg.value; paint(); saveWidgetState(); });
    opacity.addEventListener('input', () => { widgetState.opacity = Number(opacity.value); paint(); saveWidgetState(); });
    display.addEventListener('change', () => { widgetState.display = display.value; paint(); saveWidgetState(); });
    panel.querySelector('[data-close]').addEventListener('click', close);
    paint();
  });
}

function showWidgetPicker(anchor) {
  popover(anchor, (box, close) => {
    box.classList.add('widget-picker');
    const title = document.createElement('div');
    title.className = 'widget-picker-title';
    title.textContent = '组件';
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'widget-option';
    option.innerHTML = `${icon('clock')}<span>时间组件</span>`;
    if (widgetState.visible) {
      option.disabled = true;
      option.innerHTML += '<span class="menu-check">已添加</span>';
    }
    option.addEventListener('click', () => {
      widgetState.visible = true;
      saveWidgetState();
      close();
      renderHome(anchor.closest('.page'));
    });
    box.append(title, option);
  }, { placement: 'top-end' });
}
export const render = renderHome;
