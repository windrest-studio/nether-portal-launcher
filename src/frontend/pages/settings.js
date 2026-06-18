import { appState, setState } from '../state.js';
import { api } from '../api.js';
import { icon } from '../icons.js';
import { toast } from '../components/toast.js';
import { escapeHtml } from '../ui/sanitize.js';

const groups = [
  ['general','常规','settings'],
  ['accounts','账户','account'],
  ['game','游戏','play'],
  ['mods-packs','模组与整合包','mod'],
  ['downloads','下载','download'],
  ['interface','界面','language'],
  ['performance','性能','speed'],
  ['advanced','高级','shield']
];

function currentSettings() {
  return appState.settings?.user || appState.settings || {};
}

function valueOf(group, key, fallback = '') {
  const values = currentSettings()[group] || {};
  return values[key] ?? fallback;
}

export function renderSettings(page) {
  page.innerHTML = `<section class="settings-layout landscape-locked">
    <nav class="side-list settings-nav glass-card">${groups.map(([key,label,iconName]) => `<button data-group="${key}" class="${appState.settingsGroup === key ? 'active' : ''}">${icon(iconName)}<span>${label}</span></button>`).join('')}</nav>
    <section class="detail-panel settings-detail">${settingDetail(appState.settingsGroup)}</section>
    <div class="orientation-lock glass-card"><strong>请旋转屏幕至横屏模式</strong><span>设置页需要横屏分屏空间。</span></div>
  </section>`;
  page.querySelectorAll('[data-group]').forEach(button => button.addEventListener('click', () => setState({ settingsGroup: button.dataset.group })));
  page.querySelector('[data-save-settings]')?.addEventListener('click', () => saveGroup(page));
  page.querySelector('[data-add-offline]')?.addEventListener('click', addOfflineAccount);
  page.querySelector('[data-start-ms]')?.addEventListener('click', startMicrosoftLogin);
}

function settingDetail(key) {
  const label = groups.find(item => item[0] === key)?.[1] || '常规';
  return `<div class="setting-summary"><strong>${label}</strong><div class="secondary-text">${summaryFor(key)}</div></div>${cardsFor(key)}<div class="settings-bottom"><button class="pill-button primary" data-save-settings>保存设置</button></div>`;
}

function summaryFor(key) {
  const settings = currentSettings();
  const summary = {
    general: `目录 ${settings.launch?.gameDirectory || '.minecraft'} / 语言 ${settings.appearance?.language || 'zh-CN'} / 主题 ${settings.appearance?.theme || 'light'}`,
    accounts: `账号 ${appState.accounts.accounts.length} 个 / 皮肤 ${settings.account?.skinModel || 'steve'} / Token ${settings.account?.tokenRefreshLeadMinutes || 30} 分钟`,
    game: `Java ${settings.runtime?.globalJavaPath || '自动检测'} / 内存 ${settings.runtime?.minMemoryMb || 1024}-${settings.runtime?.maxMemoryMb || 4096} MB`,
    'mods-packs': `来源 ${settings.content?.defaultSource || 'modrinth'} / 隔离 ${settings.launch?.versionIsolation ? '开启' : '关闭'}`,
    downloads: `源 ${settings.network?.mirror || 'official'} / 并发 ${settings.network?.concurrency || 4} / 代理 ${settings.network?.proxyMode || 'system'}`,
    interface: `壁纸 ${settings.appearance?.backgroundKind || 'gradient'} / 动画 ${settings.appearance?.motionLevel || 'standard'}`,
    performance: `GPU ${settings.window?.gpuPreference || 'system'} / 后台下载 ${settings.network?.backgroundDownloads ? '开启' : '关闭'}`,
    advanced: `日志 ${settings.debug?.logLevel || 'info'} / 自动检查 ${settings.updates?.autoCheck ? '开启' : '关闭'}`
  };
  return summary[key] || '';
}

function cardsFor(key) {
  if (key === 'general') return generalCards();
  if (key === 'accounts') return accountCards();
  if (key === 'game') return gameCards();
  if (key === 'mods-packs') return modpackCards();
  if (key === 'downloads') return downloadCards();
  if (key === 'interface') return interfaceCards();
  if (key === 'performance') return performanceCards();
  return advancedCards();
}

function generalCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card wide"><h3>游戏目录</h3>${inputField('launch', 'gameDirectory', valueOf('launch', 'gameDirectory', '.minecraft'))}</div>
    <div class="setting-card"><h3>启动器语言</h3>${selectField('appearance', 'language', valueOf('appearance', 'language', 'zh-CN'), [['zh-CN','简体中文'],['zh-TW','繁体中文'],['en-US','English'],['ja-JP','日本語']])}</div>
    <div class="setting-card"><h3>自动更新检查</h3>${booleanField('updates', 'autoCheck', valueOf('updates', 'autoCheck', true))}</div>
    <div class="setting-card"><h3>启动器主题</h3>${selectField('appearance', 'theme', valueOf('appearance', 'theme', 'light'), [['light','浅色'],['dark','深色'],['system','跟随系统']])}</div>
  </div>`;
}

function accountCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card wide"><h3>当前账户信息</h3>${appState.accounts.accounts.map(account => `<div class="account-setting-row"><span class="mini-avatar">${account.skinUrl ? `<img src="${escapeHtml(account.skinUrl)}" alt="">` : '<img src="/assets/skins/steve.png" alt="">'}</span><span><strong>${escapeHtml(account.name)}</strong><br><span class="secondary-text">${escapeHtml(account.loginMethodLabel)}</span></span><button class="pill-button">${account.id === appState.accounts.selectedAccountId ? '当前账户' : '切换账户'}</button></div>`).join('') || '<p>未添加账户</p>'}</div>
    <div class="setting-card"><h3>账户切换</h3><button class="pill-button primary" data-start-ms>微软登录</button><button class="pill-button">外置登录</button><button class="pill-button" data-add-offline>离线登录</button></div>
    <div class="setting-card"><h3>皮肤管理</h3>${selectField('account', 'skinModel', valueOf('account', 'skinModel', 'steve'), [['steve','Steve'],['alex','Alex']])}${inputField('account', 'skinFile', valueOf('account', 'skinFile', ''))}</div>
    <div class="setting-card"><h3>披风管理</h3>${inputField('account', 'capeFile', valueOf('account', 'capeFile', ''))}</div>
  </div>`;
}

function gameCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card wide"><h3>Java路径</h3>${inputField('runtime', 'globalJavaPath', valueOf('runtime', 'globalJavaPath', ''))}</div>
    <div class="setting-card"><h3>JVM参数 -Xmx</h3>${numberField('runtime', 'maxMemoryMb', valueOf('runtime', 'maxMemoryMb', 4096), 512, 131072)}</div>
    <div class="setting-card"><h3>JVM参数 -Xms</h3>${numberField('runtime', 'minMemoryMb', valueOf('runtime', 'minMemoryMb', 1024), 256, 131072)}</div>
    <div class="setting-card wide"><h3>额外JVM参数</h3>${textareaField('runtime', 'jvmArguments', valueOf('runtime', 'jvmArguments', ''))}</div>
    <div class="setting-card"><h3>游戏分辨率</h3>${numberField('window', 'width', valueOf('window', 'width', 1280), 320, 16384)}${numberField('window', 'height', valueOf('window', 'height', 720), 240, 16384)}</div>
    <div class="setting-card"><h3>全屏模式</h3>${booleanField('window', 'fullscreen', valueOf('window', 'fullscreen', false))}</div>
    <div class="setting-card wide"><h3>Java运行时管理</h3>${inputField('runtime', 'runtimePolicy', valueOf('runtime', 'runtimePolicy', 'auto'))}</div>
  </div>`;
}

function modpackCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card"><h3>模组加载器管理</h3>${booleanField('content', 'autoForge', valueOf('content', 'autoForge', false))}${booleanField('content', 'autoFabric', valueOf('content', 'autoFabric', false))}${booleanField('content', 'autoNeoForge', valueOf('content', 'autoNeoForge', false))}${booleanField('content', 'autoQuilt', valueOf('content', 'autoQuilt', false))}</div>
    <div class="setting-card"><h3>版本隔离</h3>${booleanField('launch', 'versionIsolation', valueOf('launch', 'versionIsolation', true))}${booleanField('launch', 'instanceIsolation', valueOf('launch', 'instanceIsolation', true))}</div>
    <div class="setting-card"><h3>整合包导入</h3>${selectField('content', 'modpackImportStrategy', valueOf('content', 'modpackImportStrategy', 'wizard'), [['wizard','向导'],['replace','覆盖'],['merge','合并']])}</div>
    <div class="setting-card"><h3>模组源平台</h3>${selectField('content', 'defaultSource', valueOf('content', 'defaultSource', 'modrinth'), [['modrinth','Modrinth'],['curseforge','CurseForge'],['all','全部']])}</div>
  </div>`;
}

function downloadCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card"><h3>下载源选择</h3>${selectField('network', 'mirror', valueOf('network', 'mirror', 'official'), [['official','官方源'],['modrinth','Modrinth'],['curseforge','CurseForge'],['auto','自动']])}</div>
    <div class="setting-card"><h3>并发线程数</h3>${numberField('network', 'concurrency', valueOf('network', 'concurrency', 4), 1, 16)}</div>
    <div class="setting-card wide"><h3>下载路径</h3>${inputField('network', 'downloadDirectory', valueOf('network', 'downloadDirectory', ''))}</div>
    <div class="setting-card"><h3>下载速度限制</h3>${booleanField('network', 'limitSpeed', valueOf('network', 'limitSpeed', false))}${numberField('network', 'speedLimitKbps', valueOf('network', 'speedLimitKbps', 0), 0, 1048576)}</div>
  </div>`;
}

function interfaceCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card"><h3>主题切换</h3>${selectField('appearance', 'theme', valueOf('appearance', 'theme', 'light'), [['light','亮色'],['dark','暗色'],['system','跟随系统']])}</div>
    <div class="setting-card"><h3>壁纸与模糊</h3>${selectField('appearance', 'backgroundKind', valueOf('appearance', 'backgroundKind', 'gradient'), [['solid','纯色'],['gradient','渐变'],['custom','自定义图片']])}${inputField('appearance', 'backgroundImage', valueOf('appearance', 'backgroundImage', ''))}${numberField('appearance', 'blurPercent', valueOf('appearance', 'blurPercent', 50), 0, 100)}</div>
    <div class="setting-card"><h3>字体与缩放</h3>${numberField('appearance', 'fontScale', valueOf('appearance', 'fontScale', 100), 80, 140)}</div>
    <div class="setting-card"><h3>动画效果</h3>${selectField('appearance', 'motionLevel', valueOf('appearance', 'motionLevel', 'standard'), [['standard','开启'],['reduced','关闭']])}</div>
  </div>`;
}

function performanceCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card"><h3>内存分配</h3>${numberField('runtime', 'maxMemoryMb', valueOf('runtime', 'maxMemoryMb', 4096), 512, 131072)}</div>
    <div class="setting-card"><h3>硬件加速</h3>${selectField('window', 'gpuPreference', valueOf('window', 'gpuPreference', 'system'), [['system','系统'],['high-performance','高性能'],['low-power','低功耗']])}</div>
    <div class="setting-card"><h3>启动加速</h3>${booleanField('launch', 'preloadEnabled', valueOf('launch', 'preloadEnabled', true))}</div>
    <div class="setting-card"><h3>后台下载</h3>${booleanField('network', 'backgroundDownloads', valueOf('network', 'backgroundDownloads', true))}</div>
  </div>`;
}

function advancedCards() {
  return `<div class="settings-detail-grid">
    <div class="setting-card"><h3>调试日志</h3>${selectField('debug', 'logLevel', valueOf('debug', 'logLevel', 'info'), [['info','Info'],['warn','Warn'],['error','Error'],['debug','Debug']])}${booleanField('debug', 'performanceLogs', valueOf('debug', 'performanceLogs', false))}</div>
    <div class="setting-card"><h3>实验性功能</h3>${booleanField('debug', 'enabled', valueOf('debug', 'enabled', false))}</div>
    <div class="setting-card"><h3>重置所有设置</h3><button class="pill-button danger">重置设置</button></div>
  </div>`;
}

function inputField(group, key, value) {
  return `<label class="field">${key}<input data-store-group="${group}" data-setting="${key}" value="${escapeHtml(value)}"></label>`;
}

function textareaField(group, key, value) {
  return `<label class="field">${key}<textarea data-store-group="${group}" data-setting="${key}" rows="4">${escapeHtml(value)}</textarea></label>`;
}

function numberField(group, key, value, min, max) {
  return `<label class="field">${key}<input data-store-group="${group}" data-setting="${key}" type="number" min="${min}" max="${max}" value="${escapeHtml(value)}"></label>`;
}

function booleanField(group, key, value) {
  return `<label class="switch-row"><span>${key}</span><input data-store-group="${group}" data-setting="${key}" type="checkbox" ${value ? 'checked' : ''}></label>`;
}

function selectField(group, key, value, options) {
  return `<label class="field">${key}<select data-store-group="${group}" data-setting="${key}">${options.map(([option,label]) => `<option value="${option}" ${option === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`;
}

async function saveGroup(page) {
  const buckets = new Map();
  for (const input of page.querySelectorAll('[data-setting][data-store-group]')) {
    const group = input.dataset.storeGroup;
    if (!buckets.has(group)) buckets.set(group, {});
    if (input.type === 'checkbox') buckets.get(group)[input.dataset.setting] = input.checked;
    else if (input.type === 'number') buckets.get(group)[input.dataset.setting] = Number(input.value);
    else buckets.get(group)[input.dataset.setting] = input.value;
  }
  let user = currentSettings();
  for (const [group, values] of buckets.entries()) user = await api.updateSettings(group, values);
  const settings = { ...(appState.settings || {}), user };
  setState({ settings });
  toast('设置已保存');
}

async function addOfflineAccount() {
  const name = prompt('账号名称');
  if (!name) return;
  const accounts = await api.accountAction({ action: 'offline', name });
  setState({ accounts });
  toast('账号已添加');
}

async function startMicrosoftLogin() {
  try {
    const device = await api.microsoftDevice();
    toast(`访问 ${device.verification_uri} 并输入 ${device.user_code}`, 7000);
  } catch (error) {
    toast(error.message, 6000);
  }
}
