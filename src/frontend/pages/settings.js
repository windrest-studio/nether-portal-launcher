import { appState, setState } from '../state.js';
import { api } from '../api.js';
import { icon } from '../icons.js';
import { toast } from '../components/toast.js';
import { escapeHtml } from '../ui/sanitize.js';

const groups = [
  ['accounts-skins','账号与皮肤','account'],['java-runtime','Java 与运行时','java'],['launch-instances','启动与实例','play'],['window-performance','窗口与性能','window'],['appearance-language','界面与语言','language'],['downloads-network','下载与网络','network'],['content-loaders','内容与加载器','mod'],['backup-restore','备份与恢复','backup'],['environment-variables','环境变量','terminal'],['servers-authentication','服务器与验证','server'],['debug-logs','调试与日志','shield'],['updates-shortcuts','更新与快捷启动','keyboard']
];

const groupMap = {
  'accounts-skins': 'account',
  'java-runtime': 'runtime',
  'launch-instances': 'launch',
  'window-performance': 'window',
  'appearance-language': 'appearance',
  'downloads-network': 'network',
  'content-loaders': 'content',
  'backup-restore': 'backup',
  'environment-variables': 'environment',
  'servers-authentication': 'servers',
  'debug-logs': 'debug',
  'updates-shortcuts': 'updates'
};

export function renderSettings(page) {
  page.innerHTML = `<section class="settings-layout">
    <nav class="side-list glass-card">${groups.map(([key,label,iconName]) => `<button data-group="${key}" class="${appState.settingsGroup === key ? 'active' : ''}">${icon(iconName)}<span>${label}</span></button>`).join('')}</nav>
    <section class="detail-panel glass-card">${settingDetail(appState.settingsGroup)}</section>
  </section>`;
  page.querySelectorAll('[data-group]').forEach(button => button.addEventListener('click', () => setState({ settingsGroup: button.dataset.group })));
  page.querySelector('[data-save-settings]')?.addEventListener('click', () => saveGroup(page, appState.settingsGroup));
  page.querySelector('[data-add-offline]')?.addEventListener('click', addOfflineAccount);
  page.querySelector('[data-start-ms]')?.addEventListener('click', startMicrosoftLogin);
}

function currentSettings() {
  return appState.settings?.user || appState.settings || {};
}

function settingDetail(key) {
  const label = groups.find(item => item[0] === key)?.[1] || '';
  const settings = currentSettings();
  const sourceGroup = groupMap[key];
  const values = settings[sourceGroup] || {};
  return `<div class="setting-summary"><strong>${label}</strong><div class="secondary-text">${summaryFor(key, values)}</div></div>${cardsFor(key, values)}<div class="settings-bottom"><button class="pill-button primary" data-save-settings>保存设置</button></div>`;
}

function summaryFor(key, values) {
  const summaries = {
    'accounts-skins': `当前账号 ${appState.accounts.accounts.length} 个 / 皮肤模型 ${values.skinModel || 'steve'} / Token 提前刷新 ${values.tokenRefreshLeadMinutes || 30} 分钟`,
    'java-runtime': `Java ${values.globalJavaPath || '自动检测'} / 内存 ${values.minMemoryMb || 1024}-${values.maxMemoryMb || 4096} MB`,
    'launch-instances': `实例隔离 ${values.instanceIsolation ? '开启' : '关闭'} / 离线模式 ${values.offlineMode ? '开启' : '关闭'}`,
    'window-performance': `${values.width || 1280}×${values.height || 720} / 全屏 ${values.fullscreen ? '开启' : '关闭'} / GPU ${values.gpuPreference || 'system'}`,
    'appearance-language': `主题 ${values.theme || 'light'} / 语言 ${values.language || 'zh-CN'} / 布局 ${values.layout || 'standard'}`,
    'downloads-network': `镜像 ${values.mirror || 'official'} / 并发 ${values.concurrency || 4} / 代理 ${values.proxyMode || 'system'}`,
    'content-loaders': `来源 ${values.defaultSource || 'modrinth'} / 冲突策略 ${values.conflictStrategy || 'warn'}`,
    'backup-restore': `周期 ${values.cycle || 'off'} / 保留 ${values.retentionCount || 10} 份`,
    'environment-variables': '合并优先级：实例 > 自定义 > 全局 > 系统',
    'servers-authentication': `直连 ${values.directConnect ? '开启' : '关闭'} / 内置服务端 ${values.builtInServer ? '开启' : '关闭'}`,
    'debug-logs': `日志级别 ${values.logLevel || 'info'} / 崩溃分析 ${values.crashAnalysis ? '开启' : '关闭'}`,
    'updates-shortcuts': `频道 ${values.channel || 'stable'} / 自动检查 ${values.autoCheck ? '开启' : '关闭'}`
  };
  return summaries[key] || '';
}

function cardsFor(key, values) {
  if (key === 'accounts-skins') return accountCards(values);
  if (key === 'java-runtime') return runtimeCards(values);
  if (key === 'launch-instances') return launchCards(values);
  if (key === 'window-performance') return windowCards(values);
  if (key === 'appearance-language') return appearanceCards(values);
  if (key === 'downloads-network') return networkCards(values);
  if (key === 'content-loaders') return contentCards(values);
  if (key === 'backup-restore') return backupCards(values);
  if (key === 'environment-variables') return environmentCards(values);
  if (key === 'servers-authentication') return serverCards(values);
  if (key === 'debug-logs') return debugCards(values);
  return updateCards(values);
}

function accountCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card wide"><h3>当前账号</h3>${appState.accounts.accounts.map(account => `<div class="account-setting-row"><span class="mini-avatar"></span><span><strong>${escapeHtml(account.name)}</strong><br><span class="secondary-text">${escapeHtml(account.loginMethodLabel)}</span></span><button class="pill-button">${account.id === appState.accounts.selectedAccountId ? '当前账号' : '切换账号'}</button></div>`).join('') || '<p>未添加账号</p>'}</div><div class="setting-card"><h3>添加账号</h3><button class="pill-button primary" data-start-ms>微软登录</button><button class="pill-button">外置登录</button><button class="pill-button" data-add-offline>离线登录</button></div><div class="setting-card"><h3>皮肤</h3>${selectField('skinModel', values.skinModel || 'steve', [['steve','Steve'],['alex','Alex']])}<label class="field">Token 刷新提前时间<input data-setting="tokenRefreshLeadMinutes" type="number" value="${values.tokenRefreshLeadMinutes || 30}"></label></div></div>`;
}

function runtimeCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card wide"><h3>全局 Java 路径</h3><label class="field">路径<input data-setting="globalJavaPath" value="${escapeHtml(values.globalJavaPath || '')}"></label><button class="pill-button">检测 Java</button></div><div class="setting-card"><h3>内存</h3><label class="field">最小内存<input data-setting="minMemoryMb" type="number" value="${values.minMemoryMb || 1024}"></label><label class="field">最大内存<input data-setting="maxMemoryMb" type="number" value="${values.maxMemoryMb || 4096}"></label></div><div class="setting-card wide"><h3>JVM 参数</h3><label class="field">参数<textarea data-setting="jvmArguments" rows="4">${escapeHtml(values.jvmArguments || '')}</textarea></label></div></div>`;
}

function launchCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>启动参数</h3><label class="field">游戏参数<textarea data-setting="gameArguments" rows="4">${escapeHtml(values.gameArguments || '')}</textarea></label></div><div class="setting-card"><h3>脚本</h3><label class="field">前置命令<input data-setting="preLaunchCommand" value="${escapeHtml(values.preLaunchCommand || '')}"></label><label class="field">后置命令<input data-setting="postLaunchCommand" value="${escapeHtml(values.postLaunchCommand || '')}"></label></div><div class="setting-card"><h3>隔离</h3>${booleanField('versionIsolation', values.versionIsolation)}${booleanField('instanceIsolation', values.instanceIsolation)}${booleanField('offlineMode', values.offlineMode)}</div></div>`;
}

function windowCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>窗口尺寸</h3><label class="field">宽度<input data-setting="width" type="number" value="${values.width || 1280}"></label><label class="field">高度<input data-setting="height" type="number" value="${values.height || 720}"></label>${booleanField('fullscreen', values.fullscreen)}</div><div class="setting-card"><h3>性能</h3>${booleanField('unlockFps', values.unlockFps)}${booleanField('disableVsync', values.disableVsync)}${selectField('gpuPreference', values.gpuPreference || 'system', [['system','系统'],['high-performance','高性能'],['low-power','低功耗']])}</div></div>`;
}

function appearanceCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>主题</h3>${selectField('theme', values.theme || 'light', [['light','亮色'],['dark','暗色'],['system','跟随系统']])}<label class="field">强调色<input data-setting="accentColor" type="color" value="${escapeHtml(values.accentColor || '#48BDFB')}"></label></div><div class="setting-card"><h3>语言与布局</h3><label class="field">语言<input data-setting="language" value="${escapeHtml(values.language || 'zh-CN')}"></label>${selectField('layout', values.layout || 'standard', [['compact','紧凑'],['standard','标准'],['wide','宽屏']])}</div><div class="setting-card"><h3>背景</h3>${selectField('backgroundKind', values.backgroundKind || 'gradient', [['solid','纯色'],['gradient','渐变'],['custom','自定义图片']])}<label class="field">图片地址<input data-setting="backgroundImage" value="${escapeHtml(values.backgroundImage || '')}"></label></div></div>`;
}

function networkCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>下载源</h3>${selectField('mirror', values.mirror || 'official', [['official','官方'],['auto','自动'],['bmcl','BMCLAPI']])}<label class="field">并发下载<input data-setting="concurrency" type="number" value="${values.concurrency || 4}"></label></div><div class="setting-card"><h3>代理</h3>${selectField('proxyMode', values.proxyMode || 'system', [['system','系统'],['none','关闭'],['manual','手动']])}<label class="field">代理地址<input data-setting="proxyUrl" value="${escapeHtml(values.proxyUrl || '')}"></label></div><div class="setting-card"><h3>校验与缓存</h3>${booleanField('verifySha1', values.verifySha1)}${booleanField('offlineCache', values.offlineCache)}${booleanField('p2pEnabled', values.p2pEnabled)}</div></div>`;
}

function contentCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>自动安装</h3>${booleanField('autoForge', values.autoForge)}${booleanField('autoFabric', values.autoFabric)}${booleanField('autoOptifine', values.autoOptifine)}</div><div class="setting-card"><h3>内容策略</h3>${selectField('defaultSource', values.defaultSource || 'modrinth', [['modrinth','Modrinth'],['curseforge','CurseForge']])}${selectField('conflictStrategy', values.conflictStrategy || 'warn', [['warn','提醒'],['skip','跳过'],['overwrite','覆盖']])}</div><div class="setting-card"><h3>整合包</h3>${selectField('modpackExportFormat', values.modpackExportFormat || 'mrpack', [['mrpack','mrpack'],['zip','zip']])}</div></div>`;
}

function backupCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>周期</h3>${selectField('cycle', values.cycle || 'off', [['off','关闭'],['prelaunch','启动前'],['daily','每日'],['weekly','每周']])}<label class="field">保留份数<input data-setting="retentionCount" type="number" value="${values.retentionCount || 10}"></label></div><div class="setting-card wide"><h3>内容</h3><div class="check-grid">${['worlds','options','config','mods','screenshots','resourcepacks','shaderpacks'].map(name => `<label><input type="checkbox" data-array="include" value="${name}" ${(values.include || []).includes(name) ? 'checked' : ''}>${name}</label>`).join('')}</div></div></div>`;
}

function environmentCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card wide"><h3>全局环境变量</h3><label class="field">JSON<textarea data-json="global" rows="6">${escapeHtml(JSON.stringify(values.global || {}, null, 2))}</textarea></label></div><div class="setting-card wide"><h3>自定义变量</h3><label class="field">JSON<textarea data-json="custom" rows="6">${escapeHtml(JSON.stringify(values.custom || {}, null, 2))}</textarea></label></div></div>`;
}

function serverCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>直连</h3>${booleanField('directConnect', values.directConnect)}${booleanField('syncFavorites', values.syncFavorites)}</div><div class="setting-card"><h3>内置服务端</h3>${booleanField('builtInServer', values.builtInServer)}<label class="field">内存<input data-setting="builtInServerMemoryMb" type="number" value="${values.builtInServerMemoryMb || 2048}"></label></div><div class="setting-card"><h3>验证服务器</h3><label class="field">Auth URL<input data-setting="authServerUrl" value="${escapeHtml(values.authServerUrl || '')}"></label><label class="field">Client Token<input data-setting="clientToken" value="${escapeHtml(values.clientToken || '')}"></label></div></div>`;
}

function debugCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>调试</h3>${booleanField('enabled', values.enabled)}${booleanField('performanceLogs', values.performanceLogs)}${booleanField('showLaunchCommand', values.showLaunchCommand)}</div><div class="setting-card"><h3>日志</h3>${selectField('logLevel', values.logLevel || 'info', [['info','Info'],['warn','Warn'],['error','Error'],['debug','Debug']])}${booleanField('crashAnalysis', values.crashAnalysis)}</div><div class="setting-card"><h3>诊断</h3><button class="pill-button">导出诊断包</button><button class="pill-button danger">清空日志</button></div></div>`;
}

function updateCards(values) {
  return `<div class="settings-detail-grid"><div class="setting-card"><h3>版本检查</h3>${selectField('channel', values.channel || 'stable', [['stable','稳定版'],['preview','预览版']])}${booleanField('autoCheck', values.autoCheck)}</div><div class="setting-card"><h3>快捷启动</h3><label class="field">快捷键<input data-setting="quickLaunchShortcut" value="${escapeHtml(values.quickLaunchShortcut || '')}"></label>${booleanField('launchLastInstance', values.launchLastInstance)}</div></div>`;
}

function booleanField(key, value) {
  return `<label class="switch-row"><span>${key}</span><input data-setting="${key}" type="checkbox" ${value ? 'checked' : ''}></label>`;
}

function selectField(key, value, options) {
  return `<label class="field">${key}<select data-setting="${key}">${options.map(([option,label]) => `<option value="${option}" ${option === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`;
}

async function saveGroup(page, visualGroup) {
  const group = groupMap[visualGroup];
  const values = {};
  for (const input of page.querySelectorAll('[data-setting]')) {
    if (input.type === 'checkbox') values[input.dataset.setting] = input.checked;
    else if (input.type === 'number') values[input.dataset.setting] = Number(input.value);
    else values[input.dataset.setting] = input.value;
  }
  for (const textarea of page.querySelectorAll('[data-json]')) {
    try { values[textarea.dataset.json] = JSON.parse(textarea.value || '{}'); }
    catch { toast('环境变量 JSON 无效'); return; }
  }
  const includeBoxes = [...page.querySelectorAll('[data-array="include"]')];
  if (includeBoxes.length) values.include = includeBoxes.filter(input => input.checked).map(input => input.value);
  const user = await api.updateSettings(group, values);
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
