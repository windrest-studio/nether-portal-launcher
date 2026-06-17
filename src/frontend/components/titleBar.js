import { icon } from '../icons.js';
import { appState, selectedAccount, setState } from '../state.js';
import { popover } from './overlay.js';
import { toast } from './toast.js';
import { api } from '../api.js';

const nav = [
  ['home', '首页'],
  ['download', '下载'],
  ['manage', '管理'],
  ['community', '社区'],
  ['settings', '设置']
];

export function renderTitleBar(root, navigate) {
  const account = selectedAccount();
  const node = document.createElement('header');
  node.className = 'title-bar';
  node.innerHTML = `
    <button class="account-zone" type="button" aria-label="切换账号">
      <div class="avatar"></div>
      <div><div class="primary-text">${account?.name || '请选择账号'}</div><div class="secondary-text">${account?.loginMethodLabel || ''}</div></div>
    </button>
    <nav class="nav-capsule" aria-label="主导航">${nav.map(([key, label]) => `<button class="nav-item ${appState.activeTab === key ? 'active' : ''}" data-tab="${key}" title="${label}" aria-label="${label}">${icon(key)}</button>`).join('')}</nav>
    <button class="software-zone" type="button" aria-label="检测更新">
      <div><div class="primary-text">Nether Portal Launcher</div><div class="secondary-text"><span>0.7.1</span><span class="update-flag" hidden>（有新版本）</span></div></div>
    </button>`;
  node.querySelectorAll('.nav-item').forEach(button => button.addEventListener('click', () => navigate(button.dataset.tab)));
  node.querySelector('.account-zone').addEventListener('contextmenu', event => { event.preventDefault(); showAccounts(event.currentTarget); });
  let pressTimer = 0;
  node.querySelector('.account-zone').addEventListener('pointerdown', event => { pressTimer = setTimeout(() => showAccounts(event.currentTarget), 520); });
  node.querySelector('.account-zone').addEventListener('pointerup', () => clearTimeout(pressTimer));
  node.querySelector('.software-zone').addEventListener('click', async () => {
    const result = await api.updates();
    if (result.hasUpdate) toast(`发现新版本 ${result.latestVersion}`);
    else toast('已是最新版本');
  });
  root.appendChild(node);
}

function showAccounts(anchor) {
  popover(anchor, box => {
    for (const account of appState.accounts.accounts) {
      const row = document.createElement('button');
      row.innerHTML = `<strong>${account.name}</strong><br><span class="secondary-text">${account.loginMethodLabel}${account.id === appState.accounts.selectedAccountId ? ' ✓' : ''}</span>`;
      row.addEventListener('click', async () => {
        const accounts = await api.accountAction({ action: 'select', id: account.id });
        setState({ accounts });
        box.remove();
      });
      box.appendChild(row);
    }
    const add = document.createElement('button');
    add.textContent = '添加离线账号';
    add.addEventListener('click', async () => {
      const name = prompt('账号名称');
      if (name) setState({ accounts: await api.accountAction({ action: 'offline', name }) });
      box.remove();
    });
    box.appendChild(add);
  });
}
