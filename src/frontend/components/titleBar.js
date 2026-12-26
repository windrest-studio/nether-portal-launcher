import { api } from '../api.js';
import { appState, setState, selectedAccount } from '../state.js';
import { icon } from '../icons.js';
import { popover, modal } from './overlay.js';
import { toast } from './toast.js';
import { paintSkinHead } from '../ui/skinHead.js';
import { createNavigationMarkup } from './navigationMarkup.js';

const PHONE_PORTRAIT = '(max-width: 700px) and (orientation: portrait)';

function loginLabel(account) {
  if (!account) return '';
  if (account.loginMethodLabel) return account.loginMethodLabel;
  if (account.type === 'microsoft') return '微软账号';
  if (account.type === 'yggdrasil') return account.authServerName || '外置登录';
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

export function renderTitleBar(container, navigate, options = {}) {
  const navItems = Array.isArray(options.navItems) ? options.navItems : [];
  container.innerHTML = `
    <button class="account-chip" type="button" data-role="account" aria-haspopup="menu" aria-label="当前账号">
      <span class="skin-head" data-role="skin-head"></span>
      <span class="account-text">
        <span class="account-name">请选择账号</span>
        <span class="account-sub" hidden></span>
      </span>
    </button>
    <nav class="nav-capsule" aria-label="主导航" ${navItems.length ? '' : 'hidden'}>
      ${createNavigationMarkup(navItems, { activeId: appState.activeTab })}
    </nav>
    <button class="software-info" type="button" data-role="software" aria-label="软件信息与更新检查">
      <span class="software-name"><span data-role="app-name">Nether Portal Launcher</span><span class="update-flag" data-role="update-flag" hidden>（有新版本）</span></span>
      <span class="software-version" data-role="app-version">0.12.3</span>
    </button>`;

  const chip = container.querySelector('[data-role="account"]');
  let pressTimer = 0;
  let longPressed = false;
  const openAccounts = () => openAccountPanel(chip);
  chip.addEventListener('pointerdown', () => {
    longPressed = false;
    clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      longPressed = true;
      openAccounts();
    }, 480);
  });
  for (const event of ['pointerup', 'pointerleave', 'pointercancel']) chip.addEventListener(event, () => clearTimeout(pressTimer));
  chip.addEventListener('click', () => {
    if (longPressed) {
      longPressed = false;
      return;
    }
    openAccounts();
  });
  chip.addEventListener('contextmenu', event => {
    event.preventDefault();
    openAccounts();
  });

  container.querySelector('[data-role="software"]').addEventListener('click', checkUpdates);
  for (const button of container.querySelectorAll('.nav-item')) {
    const isSettings = button.dataset.tab === 'settings';
    let navTimer = 0;
    let navPressed = false;
    if (isSettings) {
      button.title = '设置（长按展开分类）';
      button.addEventListener('pointerdown', () => {
        if (!window.matchMedia(PHONE_PORTRAIT).matches) return;
        navPressed = false;
        clearTimeout(navTimer);
        navTimer = window.setTimeout(() => {
          navPressed = true;
          openMobileSettingsNav(button);
        }, 480);
      });
      for (const event of ['pointerup', 'pointerleave', 'pointercancel']) {
        button.addEventListener(event, () => clearTimeout(navTimer));
      }
      button.addEventListener('contextmenu', event => {
        if (!window.matchMedia(PHONE_PORTRAIT).matches || navPressed) return;
        event.preventDefault();
        clearTimeout(navTimer);
        openMobileSettingsNav(button);
      });
    }
    button.addEventListener('click', () => {
      if (isSettings && navPressed) {
        navPressed = false;
        return;
      }
      navigate(button.dataset.tab);
    });
  }

  updateTitleBar(container);
}

function openMobileSettingsNav(anchor) {
  import('../modules/settings/navPopover.js')
    .then(module => module.openSettingsNavPanel(anchor))
    .catch(error => toast(error.message, 4000));
}

export function updateTitleBar(container) {
  if (!container) return;
  const account = selectedAccount();
  paintAccount(container.querySelector('[data-role="account"]'), account);
  const nameNode = container.querySelector('[data-role="app-name"]');
  const versionNode = container.querySelector('[data-role="app-version"]');
  if (nameNode) nameNode.textContent = appState.settings?.config?.app?.name || 'Nether Portal Launcher';
  if (versionNode) versionNode.textContent = appState.settings?.config?.app?.version || '0.12.3';
  const flag = container.querySelector('[data-role="update-flag"]');
  if (flag) flag.hidden = !appState.updateInfo?.hasUpdate;
}

export function openAccountPanel(chip) {
  popover(chip, (box, close) => {
    box.style.width = '292px';
    const head = document.createElement('div');
    head.className = 'version-panel-head';
    head.textContent = '账号';
    box.appendChild(head);

    const accounts = appState.accounts?.accounts || [];
    if (!accounts.length) {
      const empty = document.createElement('div');
      empty.className = 'account-empty';
      empty.textContent = '还没有账号，从下方选择登录方式添加';
      box.appendChild(empty);
    }

    for (const account of accounts) {
      const row = document.createElement('div');
      row.className = `version-item account-row ${account.id === appState.accounts.selectedAccountId ? 'is-selected' : ''}`;
      const main = document.createElement('button');
      main.type = 'button';
      main.className = 'account-row-main';
      main.dataset.accountId = account.id;
      const face = document.createElement('span');
      face.className = 'skin-head';
      face.style.width = '32px';
      face.style.height = '32px';
      paintSkinHead(face, account);
      const meta = document.createElement('span');
      meta.className = 'version-meta';
      meta.innerHTML = `<span class="version-name">${escapeText(account.name)}</span><span class="version-loader">${escapeText(loginLabel(account))}${account.tokenStatus === 'expired' ? ' · 令牌已过期' : ''}</span>`;
      main.append(face, meta);
      if (account.id === appState.accounts.selectedAccountId) {
        const check = document.createElement('span');
        check.className = 'version-check';
        check.innerHTML = icon('check');
        main.appendChild(check);
      }
      main.addEventListener('click', async () => {
        try {
          const accountsState = await api.accountAction({ action: 'select', id: account.id });
          setState({ accounts: accountsState });
          close();
        } catch (error) {
          toast(error.message, 4000);
        }
      });
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'account-row-remove';
      remove.title = '删除账号';
      remove.setAttribute('aria-label', `删除账号 ${account.name}`);
      remove.innerHTML = icon('trash');
      remove.addEventListener('click', async event => {
        event.stopPropagation();
        if (!window.confirm(`确定删除账号 ${account.name}？本地保存的登录令牌也会一起移除。`)) return;
        try {
          const accountsState = await api.accountAction({ action: 'remove', id: account.id });
          setState({ accounts: accountsState });
          close();
          toast(`已删除账号 ${account.name}`);
        } catch (error) {
          toast(error.message, 4000);
        }
      });
      row.append(main, remove);
      box.appendChild(row);
    }

    const footer = document.createElement('div');
    footer.className = 'account-panel-footer';
    const options = [
      { key: 'microsoft', iconName: 'account', title: '微软账号', desc: '使用设备代码登录', action: openMicrosoftAccount },
      { key: 'offline', iconName: 'skin', title: '离线账号', desc: '仅在本机生成玩家档案', action: openOfflineAccount },
      { key: 'yggdrasil', iconName: 'server', title: '外置登录', desc: 'Yggdrasil 认证服务器', action: openYggdrasilAccount }
    ];
    for (const option of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'account-option';
      button.dataset.option = option.key;
      button.innerHTML = `
        <span class="account-option-icon">${icon(option.iconName)}</span>
        <span class="account-option-text">
          <span class="account-option-title">${option.title}</span>
          <span class="account-option-desc">${option.desc}</span>
        </span>`;
      button.addEventListener('click', () => {
        close();
        option.action();
      });
      footer.appendChild(button);
    }
    box.appendChild(footer);
  }, { placement: 'bottom-start', className: 'account-panel' });
}

function modalHeader(title) {
  return `<header class="modal-head"><span class="modal-title">${title}</span><button class="modal-close" type="button" data-close aria-label="关闭">${icon('close')}</button></header>`;
}

function showFormError(panel, message) {
  const node = panel.querySelector('[data-error]');
  if (!node) return;
  node.textContent = message || '';
  node.hidden = !message;
}

function openOfflineAccount() {
  modal((panel, close) => {
    panel.innerHTML = `
      ${modalHeader('添加离线账号')}
      <div class="modal-form">
        <label class="form-field"><span>玩家名称</span><input class="text-control" data-name maxlength="16" autocomplete="off" spellcheck="false"></label>
        <label class="form-field"><span>皮肤贴图地址（可选）</span><input class="text-control" data-skin autocomplete="off" spellcheck="false"><small class="form-hint">支持 64×64 或 64×32 的 PNG 地址，留空使用默认皮肤。</small></label>
        <label class="form-field"><span>皮肤模型</span>
          <select class="select-control" data-model>
            <option value="steve">Steve（经典）</option>
            <option value="alex">Alex（纤细）</option>
          </select>
        </label>
        <p class="modal-note">离线账号只在本机生成 UUID，不连接认证服务器；皮肤贴图会下载到本地保存。</p>
        <p class="form-error" data-error hidden></p>
        <div class="modal-actions"><button class="ghost-button" type="button" data-cancel>取消</button><button class="ghost-button primary" type="button" data-submit>添加账号</button></div>
      </div>`;
    const nameInput = panel.querySelector('[data-name]');
    const submit = panel.querySelector('[data-submit]');
    panel.querySelector('[data-close]').addEventListener('click', close);
    panel.querySelector('[data-cancel]').addEventListener('click', close);
    nameInput.focus();
    submit.addEventListener('click', async () => {
      const name = nameInput.value.trim();
      const skin = panel.querySelector('[data-skin]').value.trim();
      const model = panel.querySelector('[data-model]').value;
      if (!name) {
        showFormError(panel, '请输入玩家名称');
        nameInput.focus();
        return;
      }
      submit.disabled = true;
      showFormError(panel, '');
      try {
        const previousIds = new Set((appState.accounts?.accounts || []).map(account => account.id));
        let accountsState = await api.accountAction({ action: 'offline', name, skin: skin || null, model });
        const added = accountsState.accounts.find(account => !previousIds.has(account.id));
        if (added && accountsState.selectedAccountId !== added.id) {
          accountsState = await api.accountAction({ action: 'select', id: added.id });
        }
        setState({ accounts: accountsState });
        toast(`已添加离线账号 ${name}`);
        close();
      } catch (error) {
        showFormError(panel, error.message);
        submit.disabled = false;
      }
    });
  });
}

function openYggdrasilAccount() {
  const serverDefaults = appState.settings?.user?.servers || {};
  modal((panel, close) => {
    panel.innerHTML = `
      ${modalHeader('添加外置账号')}
      <div class="modal-form">
        <div class="form-field"><span>认证服务器地址</span>
          <div class="input-action-row">
            <input class="text-control" data-server-url autocomplete="off" spellcheck="false" value="${escapeAttr(serverDefaults.authServerUrl || '')}">
            <button class="ghost-button" type="button" data-discover>识别</button>
          </div>
          <small class="form-hint">填写 Yggdrasil API 根地址，例如 https://littleskin.cn/api/yggdrasil，不用带 /authserver。</small>
        </div>
        <label class="form-field"><span>服务器名称</span><input class="text-control" data-server-name maxlength="32" autocomplete="off" value=""></label>
        <label class="form-field"><span>用户名或邮箱</span><input class="text-control" data-username autocomplete="username" spellcheck="false"></label>
        <label class="form-field"><span>密码</span><input class="text-control" type="password" data-password autocomplete="current-password"></label>
        <p class="modal-note">登录成功后令牌会写入本地加密保管库，角色皮肤会从认证服务器同步，只在启动游戏时使用。</p>
        <p class="form-error" data-error hidden></p>
        <div class="modal-actions"><button class="ghost-button" type="button" data-cancel>取消</button><button class="ghost-button primary" type="button" data-submit>登录并添加</button></div>
      </div>`;
    const urlInput = panel.querySelector('[data-server-url]');
    const nameInput = panel.querySelector('[data-server-name]');
    const discoverButton = panel.querySelector('[data-discover]');
    const submit = panel.querySelector('[data-submit]');
    panel.querySelector('[data-close]').addEventListener('click', close);
    panel.querySelector('[data-cancel]').addEventListener('click', close);
    urlInput.focus();

    discoverButton.addEventListener('click', async () => {
      const serverUrl = urlInput.value.trim();
      if (!serverUrl) {
        showFormError(panel, '请先填写认证服务器地址');
        urlInput.focus();
        return;
      }
      discoverButton.disabled = true;
      discoverButton.textContent = '识别中…';
      showFormError(panel, '');
      try {
        const meta = await api.yggdrasilMeta(serverUrl);
        urlInput.value = meta.serverUrl || serverUrl;
        if (meta.serverName) {
          nameInput.value = meta.serverName;
          toast(`已识别认证服务器：${meta.serverName}`);
        } else if (meta.implementationName) {
          nameInput.value = meta.implementationName;
          toast(`已连接认证服务器：${meta.implementationName}`);
        } else {
          toast('已连接认证服务器，请手动填写名称');
        }
      } catch (error) {
        showFormError(panel, error.message);
      } finally {
        discoverButton.disabled = false;
        discoverButton.textContent = '识别';
      }
    });

    submit.addEventListener('click', async () => {
      const serverName = nameInput.value.trim();
      const serverUrl = urlInput.value.trim();
      const username = panel.querySelector('[data-username]').value.trim();
      const password = panel.querySelector('[data-password]').value;
      if (!serverUrl || !username || !password) {
        showFormError(panel, '请填写认证服务器地址、用户名和密码');
        return;
      }
      submit.disabled = true;
      submit.textContent = '登录中…';
      showFormError(panel, '');
      try {
        const accountsState = await api.yggdrasil({ serverName, serverUrl, username, password });
        setState({ accounts: accountsState });
        const added = accountsState.accounts.find(account => account.id === accountsState.selectedAccountId);
        toast(`已添加外置账号${added ? ` ${added.name}` : ''}`);
        close();
      } catch (error) {
        showFormError(panel, error.message);
        submit.disabled = false;
        submit.textContent = '登录并添加';
      }
    });
  });
}

function friendlyAuthError(error) {
  const message = typeof error === 'string' ? error : String(error?.message || '登录失败');
  if (/invalid_client|AADSTS700016/i.test(message)) return '配置的 Microsoft 应用 ID 无效；可以清空 accounts.microsoftClientId，改用启动器内置的公开登录。';
  if (/expired_token|code has expired/i.test(message)) return '设备代码已过期，请重新获取。';
  if (/invalid_grant/i.test(message)) return '微软授权已失效，请重新获取设备代码。';
  if (/authorization_declined/i.test(message)) return '已在浏览器中取消 Microsoft 授权。';
  return message;
}

// 设备码按微软返回的间隔轮询；关闭弹窗时由 onClose 停掉定时器，避免后台继续请求。
function openMicrosoftAccount() {
  let stopActive = () => {};
  modal((panel, close) => {
    let active = true;
    let timer = 0;
    let deviceCode = '';
    let pollSeconds = 5;
    const stop = () => {
      active = false;
      clearTimeout(timer);
    };
    stopActive = stop;

    panel.innerHTML = modalHeader('添加微软账号');
    const body = document.createElement('div');
    body.className = 'modal-form';
    panel.appendChild(body);
    panel.querySelector('[data-close]').addEventListener('click', close);

    const fail = rawMessage => {
      stop();
      const message = friendlyAuthError(rawMessage);
      body.innerHTML = `
        <div class="form-error">${escapeText(message)}</div>
        <p class="modal-note">如果无法连接微软服务，请检查网络后重试；自定义 Azure 应用时再核对 accounts.microsoftClientId。</p>
        <div class="modal-actions"><button class="ghost-button" type="button" data-back>关闭</button><button class="ghost-button primary" type="button" data-retry>重新获取</button></div>`;
      body.querySelector('[data-back]').addEventListener('click', close);
      body.querySelector('[data-retry]').addEventListener('click', start);
    };

    const schedule = delay => {
      clearTimeout(timer);
      timer = setTimeout(poll, delay);
    };

    const poll = async () => {
      if (!active || !deviceCode) return;
      try {
        const result = await api.microsoftPoll(deviceCode);
        if (!active) return;
        if (result.pending) {
          if (result.interval) pollSeconds = Math.max(5, Number(result.interval) || pollSeconds);
          else if (result.error === 'slow_down') pollSeconds += 5;
          schedule(Math.max(5, pollSeconds) * 1000);
          return;
        }
        setState({ accounts: result });
        const added = result.accounts.find(account => account.id === result.selectedAccountId);
        toast(`已添加微软账号${added ? ` ${added.name}` : ''}`);
        close();
      } catch (error) {
        if (active) fail(error.message);
      }
    };

    const renderCode = code => {
      const userCode = code.user_code || code.userCode || '';
      const directUri = code.verification_uri_complete || code.verificationUriComplete || '';
      const uri = directUri || code.verification_uri || code.verificationUri || 'https://www.microsoft.com/link';
      const expiresMinutes = Math.max(1, Math.round((Number(code.expires_in) || 900) / 60));
      body.innerHTML = `
        <p class="modal-note">请在浏览器中打开下面的地址，输入设备代码完成微软授权（约 ${expiresMinutes} 分钟内有效）。</p>
        <a class="device-link" href="${escapeAttr(uri)}" target="_blank" rel="noreferrer noopener">${escapeText(uri)}</a>
        <div class="device-code-row">
          <code class="device-code" data-code>${escapeText(userCode)}</code>
          <button class="ghost-button" type="button" data-copy>${icon('copy')}复制代码</button>
        </div>
        <div class="device-wait" data-status><span class="device-spinner" aria-hidden="true"></span>正在等待浏览器中完成授权…</div>`;
      const copy = body.querySelector('[data-copy]');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(userCode);
          toast('设备代码已复制');
        } catch {
          toast('请手动选择设备代码复制');
        }
      });
    };

    async function start() {
      stop();
      active = true;
      deviceCode = '';
      body.innerHTML = '<p class="modal-note">正在向微软请求设备登录代码…</p>';
      try {
        const code = await api.microsoftDevice();
        if (!active) return;
        deviceCode = code.device_code || code.deviceCode || '';
        pollSeconds = Math.max(5, Number(code.interval) || 5);
        if (!deviceCode) throw new Error('微软返回的设备代码为空');
        renderCode(code);
        schedule(pollSeconds * 1000);
      } catch (error) {
        if (active) fail(error.message);
      }
    }

    start();
  }, { onClose: () => stopActive() });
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

function escapeAttr(value) {
  return escapeText(value).replaceAll('"', '&quot;');
}