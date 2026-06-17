import { icon } from '../icons.js';
import { appState, selectedAccount, setState } from '../state.js';
import { popover, modal } from '../components/overlay.js';
import { toast } from '../components/toast.js';
import { api } from '../api.js';

function clockText() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { time: `${hh}:${mm}`, date: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日` };
}

export function renderHome(page) {
  const account = selectedAccount();
  const version = appState.selectedVersionId || appState.installedVersions[0]?.versionId || '';
  page.innerHTML = `
    <section class="player-skin skin-player"><div class="steve"></div></section>
    <section class="home-launch glass-card">
      <div class="primary-text">${version || '请选择版本'}</div>
      <div class="secondary-text">${account ? `${account.name} · ${account.loginMethodLabel}` : '请选择账号'}</div>
      <button class="launch-button ${version && account ? '' : 'disabled'}" type="button"><strong>启动游戏</strong><span>${version || '请选择版本'}</span></button>
    </section>
    ${appState.widgetVisible ? '<section class="center-widget" data-widget="clock"><div class="clock-time"></div><div class="clock-date"></div></section>' : ''}
    <button class="fab add-widget" type="button" aria-label="添加组件">${icon('plus')}</button>`;
  const launch = page.querySelector('.launch-button');
  launch.addEventListener('click', async () => {
    if (!version || !account) { toast(!account ? '请选择账号' : '请选择版本'); return; }
    const result = await api.launch({ versionId: version });
    toast(`启动进程已创建：${result.pid}`);
  });
  launch.addEventListener('contextmenu', event => { event.preventDefault(); showVersions(launch); });
  let pressTimer = 0;
  launch.addEventListener('pointerdown', () => { pressTimer = setTimeout(() => showVersions(launch), 520); });
  launch.addEventListener('pointerup', () => clearTimeout(pressTimer));
  const widget = page.querySelector('[data-widget="clock"]');
  if (widget) setupClock(widget);
  page.querySelector('.add-widget').addEventListener('click', event => popover(event.currentTarget, box => {
    const addClock = document.createElement('button');
    addClock.textContent = '时间组件';
    addClock.addEventListener('click', () => { setState({ widgetVisible: true }); box.remove(); });
    box.appendChild(addClock);
  }));
}

function setupClock(widget) {
  const update = () => {
    const value = clockText();
    widget.querySelector('.clock-time').textContent = value.time;
    widget.querySelector('.clock-date').textContent = value.date;
  };
  update();
  setInterval(update, 1000);
  widget.addEventListener('contextmenu', event => { event.preventDefault(); showWidgetOptions(widget); });
  widget.addEventListener('pointerdown', event => {
    let moved = false;
    const start = { x: event.clientX, y: event.clientY, left: widget.offsetLeft, top: widget.offsetTop };
    const move = e => {
      moved = true;
      const parent = widget.parentElement.getBoundingClientRect();
      const rect = widget.getBoundingClientRect();
      const left = Math.min(parent.width - rect.width / 2, Math.max(rect.width / 2, start.left + e.clientX - start.x));
      const top = Math.min(parent.height - rect.height / 2, Math.max(rect.height / 2, start.top + e.clientY - start.y));
      widget.style.left = `${left}px`; widget.style.top = `${top}px`; widget.style.transform = 'translate(-50%, -50%)';
    };
    const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); if (!moved) showWidgetOptions(widget); };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
  });
}

function showWidgetOptions(anchor) {
  popover(anchor, box => {
    const personalize = document.createElement('button');
    personalize.textContent = '个性化';
    personalize.addEventListener('click', () => modal(panel => { panel.innerHTML = '<h2>时间组件</h2><div class="settings-layout"><div class="setting-card"><div class="clock-time">12:30</div><div class="clock-date">2026年6月17日</div></div><div class="setting-card"><label>组件背景<select><option>玻璃</option><option>纯色</option></select></label><label>背景透明度<input type="range" min="0" max="100" value="50"></label><label>展示设置<select><option>时间和日期</option><option>仅时间</option></select></label></div></div>'; }));
    const remove = document.createElement('button');
    remove.textContent = '移除';
    remove.addEventListener('click', () => setState({ widgetVisible: false }));
    box.append(personalize, remove);
  });
}

function showVersions(anchor) {
  popover(anchor, box => {
    const versions = appState.installedVersions.length ? appState.installedVersions : appState.versions.slice(0, 16).map(v => ({ versionId: v.id }));
    for (const version of versions) {
      const row = document.createElement('button');
      row.innerHTML = `<strong>${version.versionId}</strong><br><span class="secondary-text">无${appState.selectedVersionId === version.versionId ? ' ✓' : ''}</span>`;
      row.addEventListener('click', () => { setState({ selectedVersionId: version.versionId }); box.remove(); });
      box.appendChild(row);
    }
    const add = document.createElement('button');
    add.textContent = '+ 添加游戏版本';
    add.addEventListener('click', () => { setState({ activeTab: 'download' }); box.remove(); });
    box.appendChild(add);
  });
}
