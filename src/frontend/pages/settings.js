import { appState } from '../state.js';

const groups = [
  ['accounts-skins','账号与皮肤'],['java-runtime','Java 与运行时'],['launch-instances','启动与实例'],['window-performance','窗口与性能'],['appearance-language','界面与语言'],['downloads-network','下载与网络'],['content-loaders','内容与加载器'],['backup-restore','备份与恢复'],['environment-variables','环境变量'],['servers-authentication','服务器与验证'],['debug-logs','调试与日志'],['updates-shortcuts','更新与快捷启动']
];
let active = groups[0][0];

export function renderSettings(page) {
  page.innerHTML = `<section class="settings-layout">
    <nav class="side-list glass-card">${groups.map(([key,label]) => `<button data-group="${key}" class="${active === key ? 'active' : ''}">${label}</button>`).join('')}</nav>
    <section class="detail-panel glass-card">${settingDetail(active)}</section>
  </section>`;
  page.querySelectorAll('[data-group]').forEach(button => button.addEventListener('click', () => { active = button.dataset.group; renderSettings(page); }));
}

function settingDetail(key) {
  const label = groups.find(item => item[0] === key)?.[1] || '';
  const settings = appState.settings || {};
  const cards = {
    'accounts-skins': ['Current account / current skin / token status / authentication server status','Microsoft login','External authentication','Offline login','Token refresh and validation records'],
    'java-runtime': ['Resolved Java / runtime policy / default memory','Global Java path','Per-version Java path','Minimum memory','Maximum memory','JVM parameters'],
    'launch-instances': ['Instance isolation / script status / post-launch action','Game arguments','Pre-launch command','Post-launch command','Preview image','Offline mode'],
    'window-performance': ['Resolution / fullscreen / FPS / VSync / GPU','Window width','Window height','Fullscreen mode','Unlock FPS','GPU preference'],
    'appearance-language': ['Theme / language / layout mode','Theme','Accent color','Appearance mode','Launcher language','Custom background image'],
    'downloads-network': ['Mirror / concurrency / proxy / cache','Mirror source','P2P acceleration','Network proxy','Concurrent downloads','SHA1 verification'],
    'content-loaders': ['Default content strategy and automation','Auto-install Forge','Auto-install Fabric','Auto-install OptiFine','Conflict handling','Modpack export format'],
    'backup-restore': ['Backup cycle / retention / last backup','Automatic backup cycle','Backup content selection','Retention count','Recovery list'],
    'environment-variables': ['Effective priority: instance > custom > global > system','Global variables','Instance variables','Custom variables','Preview result'],
    'servers-authentication': ['Direct connect / authentication server / local server','Direct connect','Favorites sync','Built-in server memory','Auth server URL','Connectivity test'],
    'debug-logs': ['Debug mode / crash analysis / log level','Debug mode','Performance logs','Recent crash reports','Export diagnostics','Clear logs'],
    'updates-shortcuts': ['Launcher update / shortcut launch','Stable or preview channel','Automatic check frequency','Quick launch shortcut','Global shortcut actions']
  };
  const groupCards = cards[key].slice(1).map(item => '<div class="setting-card"><h3>' + item + '</h3>' + controlFor(item, settings) + '</div>').join('');
  return '<div class="setting-summary"><strong>' + label + '</strong><div class="secondary-text">' + cards[key][0] + '</div></div>' + groupCards + '<button class="pill-button">保存设置</button>';
}

function controlFor(item, settings) {
  if (/memory|width|height|count|frequency|Concurrent/i.test(item)) return '<label>Value<input type="number" value="4"></label>';
  if (/parameters|variables|reports|logs/i.test(item)) return '<label>Value<textarea rows="4"></textarea></label>';
  if (/mode|Theme|source|channel|cycle|strategy|proxy|format/i.test(item)) return '<label>Option<select><option>Automatic</option><option>Manual</option></select></label>';
  return `<label>Value<input value="${settings.app?.name || ''}"></label>`;
}
