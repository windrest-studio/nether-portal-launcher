import { appState } from '../state.js';

const groups = ['实例','模组','资源包','光影包','世界','服务器','整合包'];

export function renderManage(page) {
  page.innerHTML = `
    <section class="manage-layout">
      <nav class="side-list glass-card">${groups.map((group, index) => `<button class="${index === 0 ? 'active' : ''}">${group}</button>`).join('')}</nav>
      <section class="detail-panel glass-card">
        <div class="setting-summary"><strong>当前实例上下文</strong><div class="secondary-text">${appState.selectedVersionId || appState.installedVersions[0]?.versionId || '未选择实例'} · 当前账号 · 本地目录</div></div>
        <div class="setting-card"><h3>实例概览</h3><p>版本完整性、加载器状态、资源校验、最近游玩和运行计划摘要集中展示。</p></div>
        <div class="setting-card"><h3>内容列表</h3><p>模组、资源包、光影包、世界、服务器和整合包导入导出在这里统一管理。</p></div>
      </section>
      <aside class="action-panel glass-card">
        <h3>操作</h3>
        <button class="pill-button">复制实例</button>
        <button class="pill-button">重命名</button>
        <button class="pill-button">打开目录</button>
        <button class="pill-button">导出整合包</button>
      </aside>
    </section>`;
}
