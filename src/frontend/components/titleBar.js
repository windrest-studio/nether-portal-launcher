import { api } from '../api.js';
import { appState, setState, selectedAccount } from '../state.js';
import { icon } from '../icons.js';
import { popover } from './overlay.js';
import { toast } from './toast.js';
import { paintSkinHead } from '../ui/skinHead.js';

const NAV = [
  { tab: 'home', label: '首页' },
  { tab: 'download', label: '下载' },
  { tab: 'manage', label: '管理' },
  { tab: 'community', label: '社区' },
  { tab: 'settings', label: '设置' }
];

export function bodySkinUrl(account) {
  if (account?.type === 'microsoft' && account.uuid) return `https://crafatar.com/renders/body/${account.uuid}?overlay&scale=6`;
  return '/assets/skins/steve-body.png';
}

function loginLabel(account) {
  if (!account) return '';
  if (account.loginMethodLabel) return account.loginMethodLabel;
  if (account.type === 'microsoft') return '微软账号';
  if (account.type === 'yggdrasil') return account.authServerName || '认证服务器';
  return '离线账号';
}

function paintAccount(chip, account) {
  const head = chip.querySelector('.skin-head');
  const name = chip.querySelector('.account-name');
  const sub = chip.querySelector('.account-sub');
  paintSkinHead(head, account);
  name.textContent = account ? account.name : '请选择账号';
  sub.textContent = account ? loginLabel(account) : '';
  sub.hidden = !account;
  chip.title = account ? `${account.name} · ${loginLabel(account)}` : '选择账号';
}

export function renderTitleBar(container, navigate) {
  container.innerHTML = `
    <button class="account-chip" type="button" data-role="account" aria-haspopup="menu" aria-label="当前账号">
      <span class="skin-head" data-role="skin-head"></span>
      <span class="account-text">
        <span class="account-name">请选择账号</span>
        <span class="account-sub" hidden></span>
      </span>
    </button>
    <nav class="nav-capsule" aria-label="主导航">
      ${NAV.map(item => `
        <button class="nav-item" type="button" data-tab="${item.tab}" aria-label="${item.label}" aria-current="false">
          <span class="nav-icon" style="--icon:url('/assets/icons/${item.tab}.svg')"></span>
        </button>`).join('')}
    </nav>
    <button class="software-info" type="button" data-role="software" aria-label="软件信息与更新检查">
      <span class="software-name"><span data-role="app-name">Nether Portal Launcher</span><span class="update-flag" data-role="update-flag" hidden>（有新版本）</span></span>
      <span class="software-version" data-role="app-version">0.10.0</span>
    </button>`;

  const chip = container.querySelector('[data-role="account"]');
  let pressTimer = 0;
  const openAccounts = () => openAccountPanel(chip);
  chip.addEventListener('pointerdown', () => {
    clearTimeout(pressTimer);
    pressTimer = window.setTimeout(openAccounts, 480);
  });
  for (const event of ['pointerup', 'pointerleave', 'pointercancel']) chip.addEventListener(event, () => clearTimeout(pressTimer));
  chip.addEventListener('contextmenu', event => {
    event.preventDefault();
    openAccounts();
  });

  container.querySelector('[data-role="software"]').addEventListener('click', checkUpdates);
  for (const button of container.querySelectorAll('.nav-item')) {
    button.addEventListener('click', () => navigate(button.dataset.tab));
  }

  updateTitleBar(container);
}

export function updateTitleBar(container) {
  if (!container) return;
  const account = selectedAccount();
  paintAccount(container.querySelector('[data-role="account"]'), account);
  const nameNode = container.querySelector('[data-role="app-name"]');
  const versionNode = container.querySelector('[data-role="app-version"]');
  if (nameNode) nameNode.textContent = appState.settings?.config?.app?.name || 'Nether Portal Launcher';
  if (versionNode) versionNode.textContent = appState.settings?.config?.app?.version || '0.10.0';
  const flag = container.querySelector('[data-role="update-flag"]');
  if (flag) flag.hidden = !appState.updateInfo?.hasUpdate;
}

export function openAccountPanel(chip) {
  popover(chip, (box, close) => {
    box.style.width = '272px';
    const head = document.createElement('div');
    head.className = 'version-panel-head';
    head.textContent = '切换账号';
    box.appendChild(head);

    const accounts = appState.accounts?.accounts || [];
    if (!accounts.length) {
      const empty = document.createElement('div');
      empty.className = 'menu-item';
      empty.textContent = '还没有账号，请到设置中添加';
      box.appendChild(empty);
      return;
    }

    for (const account of accounts) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = `version-item ${account.id === appState.accounts.selectedAccountId ? 'is-selected' : ''}`;
      const face = document.createElement('span');
      face.className = 'skin-head';
      face.style.width = '32px';
      face.style.height = '32px';
      paintSkinHead(face, account);
      const meta = document.createElement('span');
      meta.className = 'version-meta';
      meta.innerHTML = `<span class="version-name">${escapeText(account.name)}</span><span class="version-loader">${escapeText(loginLabel(account))}</span>`;
      row.append(face, meta);
      if (account.id === appState.accounts.selectedAccountId) {
        const check = document.createElement('span');
        check.className = 'version-check';
        check.innerHTML = icon('check');
        row.appendChild(check);
      }
      row.addEventListener('click', async () => {
        try {
          const accountsState = await api.accountAction({ action: 'select', id: account.id });
          setState({ accounts: accountsState });
          close();
        } catch (error) {
          toast(error.message, 4000);
        }
      });
      box.appendChild(row);
    }
  }, { placement: 'bottom-start' });
}

async function checkUpdates() {
  try {
    const result = await api.updates();
    setState({ updateInfo: result });
    toast(result.hasUpdate ? `发现新版本 ${result.latestVersion || ''}`.trim() : '已是最新版本');
  } catch (error) {
    toast(error.message, 4000);
  }
}

function escapeText(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
