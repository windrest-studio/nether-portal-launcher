import { appState, selectedAccount, selectedInstance, setState } from '../state.js';
import { api } from '../api.js';
import { icon } from '../icons.js';
import { modal } from '../components/overlay.js';
import { toast } from '../components/toast.js';
import { escapeHtml, formatDate } from '../ui/sanitize.js';

const groups = [
  ['instances','实例', 'package'],
  ['mods','模组', 'mod'],
  ['resourcepacks','资源包', 'folder'],
  ['shaderpacks','光影包', 'shader'],
  ['worlds','世界', 'world'],
  ['servers','服务器', 'server'],
  ['modpacks','整合包', 'upload']
];

export async function loadManagement() {
  const [instances, servers] = await Promise.all([api.instances(), api.servers()]);
  setState({ instances, servers });
}

export function renderManage(page) {
  const instance = selectedInstance();
  const account = selectedAccount();
  page.innerHTML = `
    <section class="manage-layout">
      <nav class="side-list glass-card">${groups.map(([key,label,iconName]) => `<button data-group="${key}" class="${appState.managementGroup === key ? 'active' : ''}">${icon(iconName)}<span>${label}</span></button>`).join('')}</nav>
      <section class="detail-panel glass-card">
        <div class="setting-summary"><strong>当前实例上下文</strong><div class="secondary-text">${escapeHtml(instance?.name || '未选择实例')} · ${escapeHtml(instance?.versionId || appState.selectedVersionId || '未选择版本')} · ${escapeHtml(instance?.loader || 'none')} · ${escapeHtml(account?.name || '未选择账号')}</div></div>
        ${detailForGroup(appState.managementGroup, instance)}
      </section>
      <aside class="action-panel glass-card">
        <h3>操作</h3>
        <button class="pill-button primary" data-new>${icon('plus')}新建实例</button>
        <button class="pill-button" data-copy ${instance ? '' : 'disabled'}>${icon('package')}复制实例</button>
        <button class="pill-button" data-rename ${instance ? '' : 'disabled'}>${icon('keyboard')}重命名</button>
        <button class="pill-button" data-export ${instance ? '' : 'disabled'}>${icon('upload')}导出整合包</button>
        <button class="pill-button danger" data-delete ${instance ? '' : 'disabled'}>${icon('trash')}删除实例</button>
      </aside>
    </section>`;
  page.querySelectorAll('[data-group]').forEach(button => button.addEventListener('click', () => setState({ managementGroup: button.dataset.group })));
  page.querySelector('[data-new]').addEventListener('click', createInstanceDialog);
  page.querySelector('[data-copy]').addEventListener('click', async () => {
    if (!instance) return;
    const name = `${instance.name} Copy`;
    setState({ instances: await api.instanceAction({ action: 'duplicate', id: instance.id, name }) });
    toast('实例已复制');
  });
  page.querySelector('[data-rename]').addEventListener('click', () => renameDialog(instance));
  page.querySelector('[data-export]').addEventListener('click', () => toast('整合包导出信息已准备，可在实例目录中归档'));
  page.querySelector('[data-delete]').addEventListener('click', async () => {
    if (!instance) return;
    setState({ instances: await api.instanceAction({ action: 'remove', id: instance.id, removeFiles: false }) });
    toast('实例已移除');
  });
  page.querySelectorAll('[data-select-instance]').forEach(button => button.addEventListener('click', async () => {
    const instances = await api.instanceAction({ action: 'select', id: button.dataset.selectInstance });
    setState({ instances, selectedVersionId: instances.selected?.versionId || appState.selectedVersionId });
  }));
  page.querySelectorAll('[data-server-connect]').forEach(button => button.addEventListener('click', async () => {
    const result = await api.serverAction({ action: 'direct-connect', id: button.dataset.serverConnect });
    toast(result.arguments.join(' '));
  }));
}

function detailForGroup(group, instance) {
  if (group === 'instances') return `<div class="three-column-detail"><div class="content-list">${appState.instances.instances.map(item => `<button data-select-instance="${item.id}" class="list-row ${item.id === appState.instances.selectedInstanceId ? 'active' : ''}"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.versionId || '未设置')} · ${escapeHtml(item.loader || 'none')}</span></button>`).join('') || '<div class="empty-card">还没有实例</div>'}</div><div class="setting-card"><h3>实例概览</h3>${instanceSummary(instance)}</div><div class="setting-card"><h3>运行状态</h3><div class="status-list"><span>完整性</span><b>${instance ? '可检查' : '待选择'}</b><span>目录</span><b>${escapeHtml(instance?.directory || '')}</b><span>最近更新</span><b>${formatDate(instance?.updatedAt)}</b></div></div></div>`;
  if (group === 'mods') return `<div class="settings-detail-grid"><div class="setting-card"><h3>模组健康度</h3><p>${appState.instances.modHealth?.status === 'healthy' ? '没有检测到冲突' : '需要处理冲突'}</p><p>${appState.instances.modHealth?.enabled || 0} / ${appState.instances.modHealth?.total || 0} 启用</p></div><div class="setting-card"><h3>冲突</h3>${(appState.instances.modHealth?.conflicts || []).map(item => `<p>${escapeHtml(item.message)}</p>`).join('') || '<p>没有冲突</p>'}</div><div class="setting-card"><h3>操作</h3><button class="pill-button">更新检测</button><button class="pill-button">回滚更改</button></div></div>`;
  if (group === 'servers') return `<div class="three-column-detail"><div class="content-list">${appState.servers.servers?.map(item => `<button class="list-row"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(item.host)}:${item.port}</span></button>`).join('') || '<div class="empty-card">没有服务器</div>'}</div><div class="setting-card"><h3>服务器详情</h3><p>收藏、导入、导出和直连参数集中显示。</p>${appState.servers.servers?.map(item => `<button class="pill-button" data-server-connect="${item.id}">${icon('play')}直连 ${escapeHtml(item.name)}</button>`).join('') || ''}</div><div class="setting-card"><h3>本地服务端</h3><p>使用设置页中的内置服务端参数生成启动脚本。</p></div></div>`;
  if (group === 'modpacks') return `<div class="settings-detail-grid"><div class="setting-card"><h3>导入</h3><p>支持 Modrinth mrpack 识别、依赖预览和目标实例选择。</p><button class="pill-button">选择整合包</button></div><div class="setting-card"><h3>导出</h3><p>导出实例中的模组、资源包、配置和世界列表。</p><button class="pill-button">生成清单</button></div></div>`;
  const label = groups.find(item => item[0] === group)?.[1] || '';
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>${label}列表</h3><p>按目录树、启用顺序、预览和导入导出操作统一管理。</p></div><div class="setting-card"><h3>预览</h3><p>当前实例的 ${label} 内容会在这里展示。</p></div><div class="setting-card"><h3>操作</h3><button class="pill-button">导入</button><button class="pill-button">导出</button><button class="pill-button danger">删除</button></div></div>`;
}

function instanceSummary(instance) {
  if (!instance) return '<p>请选择或创建实例。</p>';
  return `<div class="status-list"><span>名称</span><b>${escapeHtml(instance.name)}</b><span>版本</span><b>${escapeHtml(instance.versionId || '')}</b><span>加载器</span><b>${escapeHtml(instance.loader || 'none')}</b><span>内存</span><b>${instance.memoryMinMb} / ${instance.memoryMaxMb} MB</b><span>目录</span><b>${escapeHtml(instance.directory)}</b></div>`;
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

function renameDialog(instance) {
  if (!instance) return;
  modal(panel => {
    panel.innerHTML = `<header class="dialog-header"><strong>重命名实例</strong></header><label class="field">名称<input data-name value="${escapeHtml(instance.name)}"></label><div class="dialog-actions"><button class="pill-button primary" data-save>保存</button></div>`;
    panel.querySelector('[data-save]').addEventListener('click', async () => {
      const name = panel.querySelector('[data-name]').value.trim();
      if (!name) return;
      const instances = await api.instanceAction({ action: 'update', id: instance.id, patch: { name } });
      setState({ instances });
      panel.closest('.modal-backdrop').remove();
    });
  });
}
