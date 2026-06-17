import { icon } from '../icons.js';
import { appState, selectedAccount, selectedInstance, selectedRuntime, setState } from '../state.js';
import { popover, modal } from '../components/overlay.js';
import { toast } from '../components/toast.js';
import { api } from '../api.js';
import { escapeHtml } from '../ui/sanitize.js';

let clockTimer = 0;

function clockText() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return { time: `${hh}:${mm}`, date: `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日` };
}

export function renderHome(page) {
  const account = selectedAccount();
  const instance = selectedInstance();
  const version = appState.selectedVersionId || instance?.versionId || appState.installedVersions[0]?.versionId || '';
  const runtime = selectedRuntime();
  const ready = Boolean(version && account);
  page.innerHTML = `
    <section class="player-skin skin-player" aria-label="当前玩家皮肤"><div class="steve"></div></section>
    <section class="home-center glass-card">
      <div class="section-kicker">运行计划</div>
      <h1>${escapeHtml(instance?.name || version || '请选择版本')}</h1>
      <div class="plan-grid">
        <span>账号</span><strong>${escapeHtml(account?.name || '未选择')}</strong>
        <span>版本</span><strong>${escapeHtml(version || '未选择')}</strong>
        <span>加载器</span><strong>${escapeHtml(instance?.loader || 'none')}</strong>
        <span>Java</span><strong>${escapeHtml(runtime.javaPath || '自动检测')}</strong>
        <span>内存</span><strong>${runtime.minMemoryMb} MB / ${runtime.maxMemoryMb} MB</strong>
        <span>模组</span><strong>${appState.instances.modHealth?.enabled || 0} 启用</strong>
      </div>
      <div class="quick-actions"><button class="pill-button" data-plan>${icon('terminal')}查看命令</button><button class="pill-button" data-open-manage>${icon('manage')}管理实例</button></div>
    </section>
    <section class="status-stack">
      <article class="status-panel glass-card"><button class="panel-close" data-hide-status>${icon('close')}</button><h3>平台状态</h3><div class="status-list"><span>Java</span><b>${runtime.javaPath ? '已指定' : '自动'}</b><span>网络</span><b>${navigator.onLine ? '在线' : '离线'}</b><span>下载队列</span><b>${appState.downloads.length}</b><span>验证服务</span><b>${account ? '已就绪' : '待选择'}</b></div></article>
      <article class="status-panel compact glass-card"><h3>常用操作</h3><button data-new-instance>${icon('plus')}新建实例</button><button data-import>${icon('upload')}导入整合包</button><button data-server>${icon('server')}服务器直连</button><button data-backup>${icon('backup')}备份实例</button></article>
    </section>
    <section class="home-launch glass-card">
      <div class="primary-text">${escapeHtml(instance?.name || version || '请选择版本')}</div>
      <div class="secondary-text">${account ? `${escapeHtml(account.name)} · ${escapeHtml(account.loginMethodLabel)}` : '请选择账号'}</div>
      <button class="launch-button ${ready ? '' : 'disabled'}" type="button"><strong>启动游戏</strong><span>${escapeHtml(version || '请选择版本')}</span></button>
      <div class="launch-meta"><span>${escapeHtml(instance?.loader || 'none')}</span><span>${runtime.maxMemoryMb} MB</span></div>
    </section>
    ${appState.widgetVisible ? '<section class="center-widget" data-widget="clock"><div class="clock-time"></div><div class="clock-date"></div></section>' : ''}
    <button class="fab add-widget" type="button" aria-label="添加组件">${icon('plus')}</button>`;
  const launch = page.querySelector('.launch-button');
  launch.addEventListener('click', async () => {
    if (!ready) { toast(!account ? '请选择账号' : '请选择版本'); return; }
    const result = await api.launch({ versionId: version, instanceId: instance?.id || '' });
    toast(`启动进程已创建：${result.pid}`);
  });
  launch.addEventListener('contextmenu', event => { event.preventDefault(); showVersions(launch); });
  let pressTimer = 0;
  launch.addEventListener('pointerdown', () => { pressTimer = setTimeout(() => showVersions(launch), 520); });
  launch.addEventListener('pointerup', () => clearTimeout(pressTimer));
  page.querySelector('[data-plan]').addEventListener('click', () => showLaunchPlan(version));
  page.querySelector('[data-open-manage]').addEventListener('click', () => setState({ activeTab: 'manage' }));
  page.querySelector('[data-new-instance]').addEventListener('click', createInstanceDialog);
  page.querySelector('[data-import]').addEventListener('click', () => toast('可在管理页的整合包区域导入本地包'));
  page.querySelector('[data-server]').addEventListener('click', () => setState({ activeTab: 'manage', managementGroup: 'servers' }));
  page.querySelector('[data-backup]').addEventListener('click', async () => {
    if (!instance?.directory) { toast('请选择实例'); return; }
    await api.backupAction({ action: 'create', name: `${instance.name} backup`, sourceDirectory: instance.directory, include: ['worlds', 'mods', 'config'] });
    toast('备份已完成');
  });
  page.querySelector('[data-hide-status]').addEventListener('click', event => event.currentTarget.closest('.status-panel').classList.add('collapsed'));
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
      const parent = widget.parentElement.getBoundingClientRect();
      const rect = widget.getBoundingClientRect();
      const left = Math.min(parent.width - rect.width / 2, Math.max(rect.width / 2, start.left + e.clientX - start.x));
      const top = Math.min(parent.height - rect.height / 2, Math.max(rect.height / 2, start.top + e.clientY - start.y));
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
  popover(anchor, box => {
    const personalize = document.createElement('button');
    personalize.textContent = '个性化';
    personalize.addEventListener('click', () => modal(panel => {
      panel.innerHTML = '<header class="dialog-header"><strong>时间组件</strong></header><div class="settings-detail-grid"><div class="setting-card clock-preview"><div class="clock-time">12:30</div><div class="clock-date">2026年6月17日</div></div><div class="setting-card"><label class="field">组件背景<select><option>玻璃</option><option>纯色</option></select></label><label class="field">背景透明度<input type="range" min="0" max="100" value="50"></label><label class="field">展示设置<select><option>时间和日期</option><option>仅时间</option></select></label></div></div>';
    }, { size: 'wide' }));
    const remove = document.createElement('button');
    remove.textContent = '移除';
    remove.addEventListener('click', () => setState({ widgetVisible: false }));
    box.append(personalize, remove);
  });
}

function showVersions(anchor) {
  popover(anchor, box => {
    const versions = appState.instances.instances.length ? appState.instances.instances.map(item => ({ versionId: item.versionId, name: item.name, loader: item.loader, id: item.id })) : appState.versions.slice(0, 18).map(v => ({ versionId: v.id, name: v.id, loader: 'none' }));
    for (const version of versions) {
      const row = document.createElement('button');
      row.className = 'version-row';
      row.innerHTML = `<span>${icon('package')}</span><span><strong>${escapeHtml(version.name || version.versionId)}</strong><br><span class="secondary-text">${escapeHtml(version.loader || 'none')}${appState.selectedVersionId === version.versionId ? ' ✓' : ''}</span></span>`;
      row.addEventListener('click', () => { setState({ selectedVersionId: version.versionId }); box.remove(); });
      box.appendChild(row);
    }
    const add = document.createElement('button');
    add.innerHTML = `${icon('plus')}添加游戏版本`;
    add.addEventListener('click', () => { setState({ activeTab: 'download' }); box.remove(); });
    box.appendChild(add);
  }, { placement: 'top' });
}

function showLaunchPlan(versionId) {
  modal(async panel => {
    panel.innerHTML = '<header class="dialog-header"><strong>启动命令</strong></header><pre class="command-preview">正在生成...</pre>';
    try {
      const plan = await api.launchPlan({ versionId });
      panel.querySelector('.command-preview').textContent = (plan.command || []).join(' ');
    } catch (error) {
      panel.querySelector('.command-preview').textContent = error.message;
    }
  }, { size: 'wide' });
}

function createInstanceDialog() {
  modal(panel => {
    panel.innerHTML = `<header class="dialog-header"><strong>新建实例</strong></header><label class="field">名称<input data-name maxlength="64"></label><label class="field">版本<input data-version value="${escapeHtml(appState.selectedVersionId || appState.versions[0]?.id || '')}"></label><label class="field">加载器<select data-loader><option value="none">None</option><option value="fabric">Fabric</option><option value="forge">Forge</option><option value="neoforge">NeoForge</option><option value="quilt">Quilt</option></select></label><div class="dialog-actions"><button class="pill-button primary" data-create>创建</button></div>`;
    panel.querySelector('[data-create]').addEventListener('click', async () => {
      const name = panel.querySelector('[data-name]').value.trim();
      const versionId = panel.querySelector('[data-version]').value.trim();
      const loader = panel.querySelector('[data-loader]').value;
      if (!name || !versionId) { toast('请输入实例名称和版本'); return; }
      const instances = await api.instanceAction({ action: 'create', name, versionId, loader });
      setState({ instances, selectedVersionId: versionId });
      panel.closest('.modal-backdrop').remove();
      toast('实例已创建');
    });
  });
}
