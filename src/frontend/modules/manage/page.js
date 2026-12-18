import { appState, selectedAccount, selectedInstance, setState } from '../../state.js';
import { api } from '../../api.js';
import { icon } from '../../icons.js';
import { modal } from '../../components/overlay.js';
import { toast } from '../../components/toast.js';
import { escapeHtml, formatDate } from '../../ui/sanitize.js';
import { versionIconMarkup } from '../../ui/versionIcon.js';

const LOADER_LABELS = { none: '原版', fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt', optifine: 'OptiFine' };

export async function loadManagement() {
  const [instances, servers] = await Promise.all([api.instances(), api.servers().catch(() => ({ servers: [] }))]);
  setState({ instances, servers });
}

export function renderManage(page) {
  const instance = selectedInstance();
  const account = selectedAccount();
  const health = appState.instances.modHealth || { total: 0, enabled: 0, conflicts: [], status: 'healthy' };
  const list = appState.instances.instances || [];

  page.innerHTML = `
    <div class="manage-page">
      <aside class="manage-rail glass-card">
        <div class="rail-head">
          <span>实例</span>
          <button class="rail-add" type="button" data-role="new" aria-label="新建实例">${icon('plus')}</button>
        </div>
        <div class="rail-list">
          ${list.length ? list.map(item => `
            <button class="instance-item ${item.id === appState.instances.selectedInstanceId ? 'is-active' : ''}" type="button" data-select="${item.id}">
              <span class="instance-icon">${versionIconMarkup({ id: item.versionId })}</span>
              <span class="instance-text">
                <span class="instance-name">${escapeHtml(item.name)}</span>
                <span class="instance-sub">${escapeHtml(item.versionId || '未设置版本')} · ${escapeHtml(LOADER_LABELS[item.loader] || item.loader || '原版')}</span>
              </span>
            </button>`).join('') : '<div class="rail-empty">还没有实例</div>'}
        </div>
        <button class="rail-create" type="button" data-role="new">${icon('plus')}新建实例</button>
      </aside>

      <section class="manage-main">
        <header class="manage-hero glass-card">
          <div class="hero-text">
            <h2>${escapeHtml(instance?.name || '未选择实例')}</h2>
            <div class="hero-meta">
              <span class="meta-chip">${escapeHtml(instance?.versionId || '未选择版本')}</span>
              <span class="meta-chip">${escapeHtml(LOADER_LABELS[instance?.loader] || instance?.loader || '原版')}</span>
              <span class="meta-chip">${instance ? `${instance.memoryMinMb}–${instance.memoryMaxMb} MB` : '内存未分配'}</span>
              <span class="meta-chip">${escapeHtml(account?.name || '未选择账号')}</span>
            </div>
          </div>
          <div class="hero-actions">
            <button class="ghost-button" type="button" data-role="duplicate" ${instance ? '' : 'disabled'}>${icon('copy')}复制</button>
            <button class="ghost-button" type="button" data-role="rename" ${instance ? '' : 'disabled'}>${icon('keyboard')}重命名</button>
            <button class="ghost-button danger" type="button" data-role="delete" ${instance ? '' : 'disabled'}>${icon('trash')}移除</button>
          </div>
        </header>

        ${instance ? `
        <div class="manage-grid">
          <article class="manage-card glass-card">
            <h3>运行状态</h3>
            <dl class="manage-facts">
              <div><dt>完整性</dt><dd>${health.status === 'healthy' ? '正常' : '需要处理'}</dd></div>
              <div><dt>最近更新</dt><dd>${formatDate(instance.updatedAt)}</dd></div>
              <div><dt>创建时间</dt><dd>${formatDate(instance.createdAt)}</dd></div>
              <div><dt>登录账号</dt><dd>${escapeHtml(account?.name || '未选择')}</dd></div>
            </dl>
          </article>
          <article class="manage-card glass-card">
            <h3>游戏目录</h3>
            <p class="manage-path">${escapeHtml(instance.directory || '')}</p>
            <p class="manage-hint">存档、模组与配置均保存在该目录下。</p>
          </article>
          <article class="manage-card glass-card">
            <h3>模组健康度</h3>
            <div class="health-line">
              <span class="health-value">${health.enabled} / ${health.total}</span>
              <span class="health-label">已启用</span>
            </div>
            <div class="health-bar"><span style="width:${health.total ? Math.round((health.enabled / health.total) * 100) : 0}%"></span></div>
            <p class="manage-hint">${health.conflicts?.length ? `检测到 ${health.conflicts.length} 处冲突` : '没有检测到冲突'}</p>
          </article>
          <article class="manage-card glass-card">
            <h3>实例操作</h3>
            <div class="manage-action-list">
              <button class="ghost-button" type="button" data-role="launch">${icon('play')}启动此实例</button>
              <button class="ghost-button" type="button" data-role="duplicate">${icon('copy')}复制实例</button>
              <button class="ghost-button danger" type="button" data-role="delete">${icon('trash')}移除实例</button>
            </div>
          </article>

        <section class="manage-content glass-card">
          <header class="manage-content-head">
            <div><h3>实例内容</h3><p>模组、资源包与存档都随实例保存在同一个目录。</p></div>
            <div class="content-tabs" role="tablist" aria-label="实例内容分类">
              <button class="content-tab is-active" type="button" data-content="mods">模组 <span>${health.total}</span></button>
              <button class="content-tab" type="button" data-content="packs">资源包 <span>0</span></button>
              <button class="content-tab" type="button" data-content="saves">存档 <span>0</span></button>
              <button class="content-tab" type="button" data-content="logs">日志</button>
            </div>
          </header>
          <div class="manage-content-body" data-role="content-body">
            <div class="content-empty">
              <span class="empty-glyph">${icon('mod')}</span>
              <div><strong>还没有安装模组</strong><p>从下载页挑选 Fabric 模组，安装后会在这里显示版本与依赖状态。</p></div>
              <button class="ghost-button" type="button" data-role="to-download">去下载模组</button>
            </div>
          </div>
        </section>
        </div>` : `
        <div class="manage-empty glass-card">
          <div class="empty-title">还没有游戏实例</div>
          <div class="empty-sub">实例把版本、加载器和存档放在同一个目录里，方便分别管理。</div>
          <button class="ghost-button" type="button" data-role="new">${icon('plus')}新建实例</button>
        </div>`}
      </section>
    </div>`;

  for (const button of page.querySelectorAll('[data-role="new"]')) button.addEventListener('click', openCreate);
  for (const button of page.querySelectorAll('[data-select]')) {
    button.addEventListener('click', async () => {
      try {
        const instances = await api.instanceAction({ action: 'select', id: button.dataset.select });
        setState({ instances, selectedVersionId: instances.selected?.versionId || appState.selectedVersionId });
        renderManage(page);
      } catch (error) {
        toast(error.message, 4000);
      }
    });
  }
  for (const button of page.querySelectorAll('[data-role="duplicate"]')) {
    button.addEventListener('click', async () => {
      if (!instance) return;
      try {
        const instances = await api.instanceAction({ action: 'duplicate', id: instance.id, name: `${instance.name} 副本` });
        setState({ instances });
        renderManage(page);
        toast('实例已复制');
      } catch (error) {
        toast(error.message, 4000);
      }
    });
  }
  for (const button of page.querySelectorAll('[data-role="rename"]')) {
    button.addEventListener('click', () => openRename(instance, page));
  }
  for (const button of page.querySelectorAll('[data-role="delete"]')) {
    button.addEventListener('click', () => openDelete(instance, page));
  }
  for (const button of page.querySelectorAll('[data-role="launch"]')) {
    button.addEventListener('click', () => {
      if (!instance) return;
      setState({ activeTab: 'home', selectedVersionId: instance.versionId });
    });
  }
  for (const button of page.querySelectorAll('[data-role="to-download"]')) {
    button.addEventListener('click', () => setState({ activeTab: 'download' }));
  }
  for (const tab of page.querySelectorAll('.content-tab')) {
    tab.addEventListener('click', () => {
      for (const item of page.querySelectorAll('.content-tab')) item.classList.toggle('is-active', item === tab);
      const body = page.querySelector('[data-role="content-body"]');
      if (!body) return;
      if (tab.dataset.content === 'logs') {
        body.innerHTML = '<div class="content-empty is-log">[等待启动] 启动一次游戏后，这里会出现最近的运行日志。</div>';
        return;
      }
      const labels = { mods: '还没有安装模组', packs: '还没有添加资源包', saves: '还没有存档' };
      const descs = { mods: '从下载页挑选 Fabric 模组，安装后会在这里显示版本与依赖状态。', packs: '资源包会改变游戏内材质，不影响实例版本。', saves: '创建世界后，存档会自动归档到这个实例。' };
      body.innerHTML = `<div class="content-empty"><span class="empty-glyph">${icon('mod')}</span><div><strong>${labels[tab.dataset.content]}</strong><p>${descs[tab.dataset.content]}</p></div><button class="ghost-button" type="button" data-role="to-download">去添加</button></div>`;
      body.querySelector('[data-role="to-download"]')?.addEventListener('click', () => setState({ activeTab: 'download' }));
    });
  }
}

function openCreate() {
  modal(panel => {
    const versions = (appState.versions || []).filter(item => item.type === 'release').slice(0, 80);
    panel.innerHTML = `
      <header class="modal-head">
        <span class="modal-title">新建实例</span>
        <button class="modal-close" type="button" data-close aria-label="关闭">${icon('close')}</button>
      </header>
      <div class="modal-form">
        <label class="form-field"><span>实例名称</span><input class="text-control" data-name maxlength="64"></label>
        <label class="form-field"><span>游戏版本</span>${versions.length
          ? `<select class="select-control" data-version>${versions.map(item => `<option value="${escapeHtml(item.id)}">${escapeHtml(item.id)}</option>`).join('')}</select>`
          : '<input class="text-control" data-version>'}</label>
        <label class="form-field"><span>模组加载器</span>
          <select class="select-control" data-loader>
            <option value="none">原版</option>
            <option value="fabric">Fabric</option>
            <option value="forge">Forge</option>
            <option value="neoforge">NeoForge</option>
            <option value="quilt">Quilt</option>
          </select>
        </label>
        <div class="modal-actions"><button class="ghost-button primary" type="button" data-create>创建实例</button></div>
      </div>`;
    panel.querySelector('[data-close]').addEventListener('click', () => panel.closest('.modal-backdrop').remove());
    panel.querySelector('[data-create]').addEventListener('click', async () => {
      const name = panel.querySelector('[data-name]').value.trim();
      const versionId = panel.querySelector('[data-version]')?.value.trim() || '';
      const loader = panel.querySelector('[data-loader]').value;
      if (!name || !versionId) {
        toast('请输入实例名称和游戏版本');
        return;
      }
      try {
        const instances = await api.instanceAction({ action: 'create', name, versionId, loader });
        setState({ instances, selectedVersionId: versionId });
        panel.closest('.modal-backdrop').remove();
        const page = document.querySelector('.page[data-page="manage"]');
        if (page) renderManage(page);
        toast('实例已创建');
      } catch (error) {
        toast(error.message, 4000);
      }
    });
  });
}

function openRename(instance, page) {
  if (!instance) return;
  modal(panel => {
    panel.innerHTML = `
      <header class="modal-head">
        <span class="modal-title">重命名实例</span>
        <button class="modal-close" type="button" data-close aria-label="关闭">${icon('close')}</button>
      </header>
      <div class="modal-form">
        <label class="form-field"><span>实例名称</span><input class="text-control" data-name value="${escapeHtml(instance.name)}"></label>
        <div class="modal-actions"><button class="ghost-button primary" type="button" data-save>保存</button></div>
      </div>`;
    panel.querySelector('[data-close]').addEventListener('click', () => panel.closest('.modal-backdrop').remove());
    panel.querySelector('[data-save]').addEventListener('click', async () => {
      const name = panel.querySelector('[data-name]').value.trim();
      if (!name) return;
      try {
        const instances = await api.instanceAction({ action: 'update', id: instance.id, patch: { name } });
        setState({ instances });
        panel.closest('.modal-backdrop').remove();
        renderManage(page);
      } catch (error) {
        toast(error.message, 4000);
      }
    });
  });
}

function openDelete(instance, page) {
  if (!instance) return;
  modal(panel => {
    panel.innerHTML = `
      <header class="modal-head">
        <span class="modal-title">移除实例</span>
        <button class="modal-close" type="button" data-close aria-label="关闭">${icon('close')}</button>
      </header>
      <div class="modal-form">
        <p class="modal-note">将移除「${escapeHtml(instance.name)}」的实例记录，目录中的文件会保留。</p>
        <div class="modal-actions">
          <button class="ghost-button" type="button" data-close>取消</button>
          <button class="ghost-button danger" type="button" data-remove>移除</button>
        </div>
      </div>`;
    for (const button of panel.querySelectorAll('[data-close]')) button.addEventListener('click', () => panel.closest('.modal-backdrop').remove());
    panel.querySelector('[data-remove]').addEventListener('click', async () => {
      try {
        const instances = await api.instanceAction({ action: 'remove', id: instance.id, removeFiles: false });
        setState({ instances });
        panel.closest('.modal-backdrop').remove();
        renderManage(page);
        toast('实例已移除');
      } catch (error) {
        toast(error.message, 4000);
      }
    });
  });
}

export const onEnter = loadManagement;
export const render = renderManage;
