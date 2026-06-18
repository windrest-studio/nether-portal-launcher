import { icon } from '../icons.js';
import { appState, selectedAccount, selectedInstance, setState } from '../state.js';
import { popover, modal } from '../components/overlay.js';
import { toast } from '../components/toast.js';
import { api } from '../api.js';
import { escapeHtml } from '../ui/sanitize.js';
import { showLaunchDetails } from '../components/taskDetails.js';

let clockTimer = 0;
let widgetPanelOpen = false;

function clockText() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { time: `${hh}:${mm}`, date: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日` };
}

function selectedVersionText() {
  const instance = selectedInstance();
  return appState.selectedVersionId || instance?.versionId || appState.installedVersions[0]?.versionId || '';
}

export function renderHome(page) {
  const account = selectedAccount();
  const instance = selectedInstance();
  const version = selectedVersionText();
  const ready = Boolean(version && account);
  page.innerHTML = `
    <section class="player-skin skin-player" aria-label="当前玩家皮肤"><img src="${escapeHtml(account?.skinUrl || '/assets/skins/steve.png')}" alt=""></section>
    <section class="home-launch exact-launch">
      <button class="launch-button ${ready ? '' : 'disabled'}" type="button"><strong>${ready ? '启动游戏' : '请选择版本'}</strong>${ready ? `<span>${escapeHtml(version)}</span>` : ''}</button>
    </section>
    ${appState.widgetVisible ? '<section class="center-widget" data-widget="clock"><div class="clock-time"></div><div class="clock-date"></div></section>' : ''}
    <button class="fab add-widget" type="button" aria-label="添加组件">${icon('plus')}</button>`;
  const launch = page.querySelector('.launch-button');
  launch.addEventListener('click', () => {
    if (!ready) { toast(!account ? '请选择账号' : '请选择版本'); return; }
    showLaunchDetails({ versionId: version, instanceId: instance?.id || '' });
  });
  launch.addEventListener('contextmenu', event => { event.preventDefault(); showVersions(launch); });
  let pressTimer = 0;
  launch.addEventListener('pointerdown', () => { pressTimer = setTimeout(() => showVersions(launch), 520); });
  launch.addEventListener('pointerup', () => clearTimeout(pressTimer));
  launch.addEventListener('pointerleave', () => clearTimeout(pressTimer));
  const widget = page.querySelector('[data-widget="clock"]');
  if (widget) setupClock(widget);
  page.querySelector('.add-widget').addEventListener('click', event => popover(event.currentTarget, box => {
    const addClock = document.createElement('button');
    addClock.innerHTML = `${icon('clock')}时间组件`;
    addClock.addEventListener('click', () => { setState({ widgetVisible: true }); box.remove(); });
    box.appendChild(addClock);
  }, { placement: 'top' }));
}

function setupClock(widget) {
  const update = () => {
    const value = clockText();
    widget.querySelector('.clock-time').textContent = value.time;
    widget.querySelector('.clock-date').textContent = value.date;
  };
  clearInterval(clockTimer);
  update();
  clockTimer = setInterval(update, 1000);
  widget.addEventListener('contextmenu', event => { event.preventDefault(); showWidgetOptions(widget); });
  widget.addEventListener('pointerdown', event => {
    let moved = false;
    const start = { x: event.clientX, y: event.clientY, left: widget.offsetLeft, top: widget.offsetTop };
    const move = e => {
      moved = true;
      if (widgetPanelOpen) document.querySelectorAll('.popover,.modal-backdrop').forEach(node => node.remove());
      widgetPanelOpen = false;
      const parent = widget.parentElement.getBoundingClientRect();
      const rect = widget.getBoundingClientRect();
      const launch = widget.parentElement.querySelector('.home-launch')?.getBoundingClientRect();
      let left = Math.min(parent.width - rect.width / 2, Math.max(rect.width / 2, start.left + e.clientX - start.x));
      let top = Math.min(parent.height - rect.height / 2, Math.max(rect.height / 2, start.top + e.clientY - start.y));
      if (launch && left - rect.width / 2 < launch.right - parent.left && top + rect.height / 2 > launch.top - parent.top) {
        left = Math.max(left, launch.right - parent.left + rect.width / 2 + 12);
      }
      widget.style.left = `${left}px`;
      widget.style.top = `${top}px`;
      widget.style.transform = 'translate(-50%, -50%)';
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      if (!moved) showWidgetOptions(widget);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  });
}

function showWidgetOptions(anchor) {
  widgetPanelOpen = true;
  popover(anchor, box => {
    const personalize = document.createElement('button');
    personalize.textContent = '个性化';
    personalize.addEventListener('click', () => {
      widgetPanelOpen = true;
      modal(panel => {
        panel.innerHTML = '<header class="dialog-header"><strong>时间组件</strong></header><div class="settings-detail-grid"><div class="setting-card clock-preview"><div class="clock-time">12:30</div><div class="clock-date">2026年6月18日</div></div><div class="setting-card"><label class="field">组件背景<select><option>玻璃</option><option>纯色</option></select></label><label class="field">背景透明度<input type="range" min="0" max="100" value="50"></label><label class="field">展示设置<select><option>时间和日期</option><option>仅时间</option></select></label></div></div>';
      }, { size: 'wide', draggable: true });
    });
    const remove = document.createElement('button');
    remove.textContent = '移除';
    remove.addEventListener('click', () => { widgetPanelOpen = false; setState({ widgetVisible: false }); });
    box.append(personalize, remove);
  });
}

function showVersions(anchor) {
  popover(anchor, box => {
    box.classList.add('version-switcher');
    const versions = appState.instances.instances.length ? appState.instances.instances.map(item => ({ versionId: item.versionId, name: item.name, loader: item.loader, id: item.id })) : appState.versions.slice(0, 36).map(v => ({ versionId: v.id, name: v.id, loader: '无' }));
    for (const version of versions) {
      const row = document.createElement('button');
      row.className = 'version-row';
      row.innerHTML = `<span>${icon('package')}</span><span><strong>${escapeHtml(version.name || version.versionId)}</strong><br><span class="secondary-text">${escapeHtml(version.loader || '无')}</span></span>${appState.selectedVersionId === version.versionId ? `<span class="row-check">${icon('check')}</span>` : ''}`;
      row.addEventListener('click', () => { setState({ selectedVersionId: version.versionId }); box.remove(); });
      box.appendChild(row);
    }
    const add = document.createElement('button');
    add.className = 'version-row';
    add.innerHTML = `${icon('plus')}<span>添加游戏版本</span>`;
    add.addEventListener('click', () => { setState({ activeTab: 'download' }); box.remove(); });
    box.appendChild(add);
  }, { placement: 'top' });
}

export function createInstanceDialog() {
  modal(panel => {
    panel.innerHTML = `<header class="dialog-header"><strong>新建实例</strong></header><label class="field">名称<input data-name maxlength="64"></label><label class="field">版本<input data-version value="${escapeHtml(selectedVersionText())}"></label><div class="dialog-actions"><button class="pill-button" data-cancel>取消</button><button class="pill-button primary" data-create>创建</button></div>`;
    panel.querySelector('[data-cancel]').addEventListener('click', () => panel.closest('.modal-backdrop').remove());
    panel.querySelector('[data-create]').addEventListener('click', async () => {
      const name = panel.querySelector('[data-name]').value.trim();
      const versionId = panel.querySelector('[data-version]').value.trim();
      if (!name || !versionId) { toast('请输入名称和版本'); return; }
      const instances = await api.instanceAction({ action: 'create', name, versionId, loader: 'none' });
      setState({ instances, selectedVersionId: versionId });
      panel.closest('.modal-backdrop').remove();
    });
  });
}
