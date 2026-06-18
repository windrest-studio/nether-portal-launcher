import { icon } from '../icons.js';
import { appState, selectedAccount, setState } from '../state.js';
import { popover, modal } from './overlay.js';
import { toast } from './toast.js';
import { api } from '../api.js';
import { escapeHtml } from '../ui/sanitize.js';

const nav = [
  ['home', '首页'],
  ['download', '下载'],
  ['community', '社区'],
  ['manage', '管理'],
  ['settings', '设置']
];

export function renderTitleBar(root, navigate) {
  const account = selectedAccount();
  const node = document.createElement('header');
  node.className = 'title-bar';
  node.innerHTML = `
    <button class="account-zone" type="button" aria-label="切换账号">
      <div class="avatar skin-head">${account?.skinUrl ? `<img src="${escapeHtml(account.skinUrl)}" alt="">` : ''}</div>
      <div><div class="primary-text">${escapeHtml(account?.name || '请选择账号')}</div><div class="secondary-text">${escapeHtml(account?.loginMethodLabel || '')}</div></div>
    </button>
    <nav class="nav-capsule" aria-label="主导航">${nav.map(([key, label]) => `<button class="nav-item ${appState.activeTab === key ? 'active' : ''}" data-tab="${key}" title="${label}" aria-label="${label}">${icon(key, { label })}</button>`).join('')}</nav>
    <button class="software-zone" type="button" aria-label="检测更新">
      <div><div class="primary-text">Nether Portal Launcher</div><div class="secondary-text"><span>0.7.11</span><span class="update-flag" hidden>（有新版本）</span></div></div>
      <img class="brand-logo" src="/assets/logo.svg" alt="">
    </button>`;
  node.querySelectorAll('.nav-item').forEach(button => button.addEventListener('click', () => navigate(button.dataset.tab)));
  node.querySelector('.account-zone').addEventListener('click', event => showAccounts(event.currentTarget));
  node.querySelector('.account-zone').addEventListener('contextmenu', event => { event.preventDefault(); showAccounts(event.currentTarget); });
  let pressTimer = 0;
  node.querySelector('.account-zone').addEventListener('pointerdown', event => { pressTimer = setTimeout(() => showAccounts(event.currentTarget), 520); });
  node.querySelector('.account-zone').addEventListener('pointerup', () => clearTimeout(pressTimer));
  node.querySelector('.software-zone').addEventListener('click', async () => {
    const result = await api.updates();
    node.querySelector('.update-flag').hidden = !result.hasUpdate;
    if (result.hasUpdate) toast(`发现新版本 ${result.latestVersion}`);
    else toast('已是最新版本');
  });
  root.appendChild(node);
}

function showAccounts(anchor) {
  popover(anchor, box => {
    const title = document.createElement('div');
    title.className = 'popover-title';
    title.textContent = '账号';
    box.appendChild(title);
    for (const account of appState.accounts.accounts) {
      const row = document.createElement('button');
      row.className = 'account-row';
      row.innerHTML = `<span class="mini-avatar"></span><span><strong>${escapeHtml(account.name)}</strong><br><span class="secondary-text">${escapeHtml(account.loginMethodLabel)}${account.id === appState.accounts.selectedAccountId ? ' ✓' : ''}</span></span>`;
      row.addEventListener('click', async () => {
        const accounts = await api.accountAction({ action: 'select', id: account.id });
        setState({ accounts });
        box.remove();
      });
      box.appendChild(row);
    }
    const add = document.createElement('button');
    add.className = 'account-row account-add';
    add.innerHTML = `${icon('plus')}<span>添加离线账号</span>`;
    add.addEventListener('click', () => {
      box.remove();
      modal(panel => {
        panel.innerHTML = `<header class="dialog-header"><strong>添加离线账号</strong></header><label class="field">账号名称<input data-name maxlength="32" autocomplete="off"></label><div class="dialog-actions"><button class="pill-button" data-cancel>取消</button><button class="pill-button primary" data-create>添加</button></div>`;
        panel.querySelector('[data-cancel]').addEventListener('click', () => panel.closest('.modal-backdrop').remove());
        panel.querySelector('[data-create]').addEventListener('click', async () => {
          const name = panel.querySelector('[data-name]').value.trim();
          if (!name) { toast('请输入账号名称'); return; }
          setState({ accounts: await api.accountAction({ action: 'offline', name }) });
          panel.closest('.modal-backdrop').remove();
        });
      });
    });
    box.appendChild(add);
  });
}
