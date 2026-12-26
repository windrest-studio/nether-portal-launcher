import { appState, setState } from '../../state.js';
import { api } from '../../api.js';
import { icon } from '../../icons.js';
import { toast } from '../../components/toast.js';
import { openAccountPanel } from '../../components/titleBar.js';
import { escapeHtml, setFieldHint } from '../../ui/sanitize.js';
import { SETTINGS_GROUPS as GROUPS } from './groups.js';

const BACKUP_ITEMS = [
  ['worlds', '世界存档'],
  ['options', '游戏选项'],
  ['config', '配置文件夹'],
  ['mods', '模组'],
  ['screenshots', '截图'],
  ['resourcepacks', '资源包'],
  ['shaderpacks', '光影包']
];

let draft = null;
let activeGroup = '';
const timers = new Map();

function settingsRoot() {
  if (!draft) {
    const source = appState.settings?.user || appState.settings || {};
    draft = structuredCloneSafe(source);
  }
  return draft;
}

function structuredCloneSafe(value) {
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value || {}));
  }
}

function groupValues(name) {
  const root = settingsRoot();
  if (!root[name]) root[name] = {};
  return root[name];
}

function queueSave(name) {
  clearTimeout(timers.get(name));
  setStatus('正在保存…');
  timers.set(name, setTimeout(async () => {
    try {
      const result = await api.updateSettings(name, groupValues(name));
      setState({ settings: result });
      draft = structuredCloneSafe(result);
      setStatus('已保存');
      setTimeout(() => setStatus(''), 1600);
    } catch (error) {
      setStatus('保存失败');
      toast(error.message, 4000);
    }
  }, 320));
}

function setStatus(text) {
  const node = document.querySelector('.settings-status');
  if (node) node.textContent = text;
}

export function renderSettings(page) {
  if (!GROUPS.some(group => group.key === appState.settingsGroup)) appState.settingsGroup = GROUPS[0].key;
  page.innerHTML = `
    <div class="settings-page">
      <aside class="settings-side">
        <div class="settings-side-title">设置</div>
        ${GROUPS.map(group => `
          <button class="settings-group" type="button" data-group="${group.key}">
            ${icon(group.icon)}<span>${group.label}</span>
          </button>`).join('')}
        <div class="settings-status" aria-live="polite"></div>
      </aside>
      <section class="settings-detail" data-role="detail"></section>
      <aside class="settings-help">
        <div class="help-kicker">本组说明</div>
        <h3 data-role="help-title">系统</h3>
        <p data-role="help-desc">控制游戏怎么启动、窗口多大，以及给高级用户的调试入口。</p>
        <div class="help-note"><span>提示</span>更改会立即写入当前配置，不需要重启启动器。</div>
        <div class="help-foot"><span>Nether Portal Launcher</span><span>0.12.3</span></div>
      </aside>
    </div>`;

  for (const button of page.querySelectorAll('.settings-group')) {
    button.addEventListener('click', () => {
      setState({ settingsGroup: button.dataset.group });
      paintGroup(page);
    });
  }
  paintGroup(page);
}

function paintGroup(page) {
  activeGroup = appState.settingsGroup;
  for (const button of page.querySelectorAll('.settings-group')) {
    button.classList.toggle('is-active', button.dataset.group === activeGroup);
  }
  const detail = page.querySelector('[data-role="detail"]');
  const meta = GROUPS.find(group => group.key === activeGroup) || GROUPS[0];
  detail.innerHTML = `<h2 class="settings-section-title">${meta.title}</h2><p class="settings-group-desc">${meta.desc}</p>`;
  detail.appendChild(buildGroup(activeGroup, detail));
  const helpTitle = page.querySelector('[data-role="help-title"]');
  const helpDesc = page.querySelector('[data-role="help-desc"]');
  if (helpTitle) helpTitle.textContent = meta.title;
  if (helpDesc) helpDesc.textContent = meta.desc;
}

document.addEventListener('npl:settings-group-selected', event => {
  const page = document.querySelector('.page[data-page="settings"]');
  if (!page || !page.classList.contains('is-active')) return;
  appState.settingsGroup = event.detail.key;
  paintGroup(page);
});

/* ------------------------------ 构建器 ------------------------------ */

function buildGroup(name, detail) {
  const fragment = document.createDocumentFragment();
  const addSection = (title, rows) => {
    if (!rows.length) return;
    const heading = document.createElement('h3');
    heading.className = 'settings-subtitle';
    heading.textContent = title;
    fragment.appendChild(heading);
    const card = document.createElement('div');
    card.className = 'settings-card';
    for (const row of rows) card.appendChild(row);
    fragment.appendChild(card);
  };

  if (name === 'system') {
    const launch = groupValues('launch');
    const windowValues = groupValues('window');
    const debug = groupValues('debug');
    addSection('启动', [
      toggleRow('版本隔离', '为每个游戏版本使用独立目录，避免模组互相影响。', launch.versionIsolation, value => { launch.versionIsolation = value; queueSave('launch'); }),
      toggleRow('实例隔离', '实例之间不共享存档与配置。', launch.instanceIsolation, value => { launch.instanceIsolation = value; queueSave('launch'); }),
      toggleRow('离线模式', '断网时仍可进入已安装的版本。', launch.offlineMode, value => { launch.offlineMode = value; queueSave('launch'); }),
      toggleRow('启动后保留启动器', '游戏启动后启动器窗口保持显示。', launch.keepLauncherVisible, value => { launch.keepLauncherVisible = value; queueSave('launch'); }),
      selectRow('启动后行为', '游戏进程启动完成后启动器如何处理。', [['keep', '保持显示'], ['hide', '最小化'], ['close', '关闭']], windowValues.behaviorAfterLaunch, value => { windowValues.behaviorAfterLaunch = value; queueSave('window'); }),
      textRow('附加游戏参数', '原样传给游戏主类的参数，留空表示不附加。', launch.gameArguments, value => { launch.gameArguments = value; queueSave('launch'); }, { wide: true, hint: '例如 -fullscreen' })
    ]);
    addSection('窗口', [
      numberRow('窗口宽度', '以像素为单位，范围 320–16384。', windowValues.width, { min: 320, max: 16384, step: 1 }, value => { windowValues.width = value; queueSave('window'); }),
      numberRow('窗口高度', '以像素为单位，范围 240–16384。', windowValues.height, { min: 240, max: 16384, step: 1 }, value => { windowValues.height = value; queueSave('window'); }),
      toggleRow('全屏启动', '直接以全屏方式进入游戏。', windowValues.fullscreen, value => { windowValues.fullscreen = value; queueSave('window'); }),
      toggleRow('解锁帧率', '移除垂直同步带来的帧率上限。', windowValues.unlockFps, value => { windowValues.unlockFps = value; queueSave('window'); }),
      toggleRow('关闭垂直同步', '可能带来画面撕裂，建议配合高刷新率屏幕使用。', windowValues.disableVsync, value => { windowValues.disableVsync = value; queueSave('window'); }),
      selectRow('图形处理器', '多显卡设备上指定游戏使用的 GPU。', [['system', '系统默认'], ['high', '高性能'], ['low', '节能']], windowValues.gpuPreference, value => { windowValues.gpuPreference = value; queueSave('window'); })
    ]);
    addSection('开发者选项', [
      toggleRow('启用调试日志', '记录更详细的运行信息，便于排查问题。', debug.enabled, value => { debug.enabled = value; queueSave('debug'); }),
      toggleRow('性能采样', '定期记录 CPU、内存与下载吞吐。', debug.performanceLogs, value => { debug.performanceLogs = value; queueSave('debug'); }),
      toggleRow('显示启动命令', '在日志中打印最终生成的 Java 命令行。', debug.showLaunchCommand, value => { debug.showLaunchCommand = value; queueSave('debug'); }),
      toggleRow('崩溃分析', '异常退出后自动收集诊断信息。', debug.crashAnalysis, value => { debug.crashAnalysis = value; queueSave('debug'); }),
      selectRow('日志级别', '控制写入磁盘的日志详细程度。', [['error', '仅错误'], ['warn', '警告'], ['info', '信息'], ['debug', '调试']], debug.logLevel, value => { debug.logLevel = value; queueSave('debug'); })
    ]);
    return fragment;
  }

  if (name === 'personal') {
    const appearance = groupValues('appearance');
    addSection('主题', [
      selectRow('主题模式', '浅色界面与壁纸保持一致的玻璃质感。', [['light', '浅色'], ['dark', '深色'], ['system', '跟随系统']], appearance.theme, value => { appearance.theme = value; queueSave('appearance'); }),
      colorRow('强调色', '用于选中态、进度条与主要按钮。', appearance.accentColor, value => {
        appearance.accentColor = value;
        document.documentElement.style.setProperty('--accent', value);
        queueSave('appearance');
      }),
      selectRow('界面语言', '重启后完整生效。', [['zh-CN', '简体中文'], ['en-US', 'English']], appearance.language, value => { appearance.language = value; queueSave('appearance'); })
    ]);
    addSection('界面风格与布局', [
      selectRow('界面风格', '当前默认沿用现有玻璃质感；经典旧版可切换到旧式卡片面。', [['current', '当前玻璃'], ['legacy', '经典旧版']], appearance.style, value => { appearance.style = value; queueSave('appearance'); }),
      selectRow('界面布局', '紧凑降低行距，宽屏拉开卡片与列表留白。', [['compact', '紧凑'], ['standard', '标准'], ['wide', '宽屏']], appearance.layout, value => { appearance.layout = value; queueSave('appearance'); })
    ]);
    let backgroundSelect = null;
    const backgroundKindRow = selectRow('背景类型', '纯色与渐变由系统生成，自定义图片可选择本地文件或填写图片地址。', [['solid', '纯色'], ['gradient', '渐变'], ['image', '自定义图片']], appearance.backgroundKind, value => {
      appearance.backgroundKind = value;
      queueSave('appearance');
    });
    backgroundSelect = backgroundKindRow.querySelector('select');
    const wallpaper = wallpaperRow(appearance, {
      onApply: value => {
        appearance.backgroundImage = value;
        queueSave('appearance');
      },
      onEnsureImage: () => {
        appearance.backgroundKind = 'image';
        if (backgroundSelect) backgroundSelect.value = 'image';
      }
    });
    addSection('背景', [backgroundKindRow, wallpaper]);
    addSection('动态效果', [
      selectRow('动态等级', '控制壁纸模糊过渡与弹层动画的强度。', [['full', '完整'], ['standard', '标准'], ['reduced', '精简']], appearance.motionLevel, value => { appearance.motionLevel = value; queueSave('appearance'); })
    ]);
    return fragment;
  }

  if (name === 'apps') {
    const content = groupValues('content');
    addSection('内容来源', [
      selectRow('默认资源来源', '下载模组、整合包与光影时优先查询的站点。', [['modrinth', 'Modrinth'], ['curseforge', 'CurseForge'], ['auto', '自动']], content.defaultSource, value => { content.defaultSource = value; queueSave('content'); }),
      toggleRow('自动匹配 Fabric 版本', '安装整合包时自动解析 Fabric 加载器。', content.autoFabric, value => { content.autoFabric = value; queueSave('content'); }),
      toggleRow('自动匹配 Forge 版本', '安装整合包时自动解析 Forge 加载器。', content.autoForge, value => { content.autoForge = value; queueSave('content'); }),
      toggleRow('自动匹配 OptiFine', '检测到光影需求时提示安装 OptiFine。', content.autoOptifine, value => { content.autoOptifine = value; queueSave('content'); }),
      selectRow('冲突处理', '模组文件重名时的默认动作。', [['warn', '提示后跳过'], ['replace', '覆盖旧文件'], ['skip', '静默跳过']], content.conflictStrategy, value => { content.conflictStrategy = value; queueSave('content'); }),
      selectRow('整合包导出格式', '分享整合包时生成的封装格式。', [['mrpack', 'Modrinth (.mrpack)'], ['zip', '压缩包 (.zip)']], content.modpackExportFormat, value => { content.modpackExportFormat = value; queueSave('content'); }),
      toggleRow('检查资源更新', '启动时检查已安装资源的新版本。', content.updateCheck, value => { content.updateCheck = value; queueSave('content'); })
    ]);
    return fragment;
  }

  if (name === 'accounts') {
    const account = groupValues('account');
    addSection('登录凭据', [
      numberRow('令牌提前刷新', '微软账号令牌到期前多少分钟自动刷新。', account.tokenRefreshLeadMinutes, { min: 5, max: 240, step: 5 }, value => { account.tokenRefreshLeadMinutes = value; queueSave('account'); }),
      numberRow('验证记录保留', '本地保留的登录验证记录条数。', account.validationHistoryLimit, { min: 1, max: 200, step: 1 }, value => { account.validationHistoryLimit = value; queueSave('account'); })
    ]);
    addSection('皮肤', [
      selectRow('皮肤模型', '决定渲染时使用 Steve 还是 Alex 的手臂宽度。', [['steve', 'Steve（经典）'], ['alex', 'Alex（纤细）']], account.skinModel, value => { account.skinModel = value; queueSave('account'); }),
      toggleRow('在标题栏显示皮肤', '关闭后标题栏仅显示账号名称。', account.showSkinInTitle, value => { account.showSkinInTitle = value; queueSave('account'); })
    ]);
    const manage = document.createElement('div');
    manage.className = 'settings-card settings-manage';
    manage.innerHTML = `
      <div class="settings-row">
        <div><div class="row-label">账号管理</div><div class="row-desc">添加微软账号、离线账号或认证服务器账号。</div></div>
        <div class="row-control"><button class="ghost-button" type="button" data-role="manage-accounts">打开账号面板</button></div>
      </div>`;
    manage.querySelector('[data-role="manage-accounts"]').addEventListener('click', () => {
      const chip = document.querySelector('.account-chip');
      if (chip) openAccountPanel(chip);
    });
    fragment.appendChild(manage);
    return fragment;
  }

  if (name === 'gaming') {
    const runtime = groupValues('runtime');
    addSection('Java 运行时', [
      textRow('全局 Java 路径', '留空时由启动器自动探测可用的 Java 可执行文件。', runtime.globalJavaPath, value => { runtime.globalJavaPath = value; queueSave('runtime'); }, { wide: true, hint: '/usr/bin/java' }),
      selectRow('运行时策略', '自动优先使用 Mojang 提供的运行时。', [['auto', '自动'], ['system', '仅系统 Java'], ['custom', '仅自定义路径']], runtime.runtimePolicy, value => { runtime.runtimePolicy = value; queueSave('runtime'); }),
      textRow('JVM 参数', '每行一个参数，或使用空格分隔。', runtime.jvmArguments, value => { runtime.jvmArguments = value; queueSave('runtime'); }, { wide: true, textarea: true, hint: '-XX:+UseG1GC' })
    ]);
    addSection('内存', [
      numberRow('最小内存', '以 MB 为单位，建议不低于 1024。', runtime.minMemoryMb, { min: 256, max: 131072, step: 256 }, value => { runtime.minMemoryMb = value; queueSave('runtime'); }),
      numberRow('最大内存', '以 MB 为单位，不能小于最小内存。', runtime.maxMemoryMb, { min: 512, max: 131072, step: 256 }, value => { runtime.maxMemoryMb = value; queueSave('runtime'); })
    ]);
    return fragment;
  }

  if (name === 'network') {
    const network = groupValues('network');
    const servers = groupValues('servers');
    addSection('下载', [
      selectRow('下载源', '官方源稳定，镜像源在部分网络环境下更快。', [['official', '官方源'], ['mirror', '镜像源']], network.mirror, value => { network.mirror = value; queueSave('network'); }),
      numberRow('并发下载数', '同时进行的文件下载数量，范围 1–16。', network.concurrency, { min: 1, max: 16, step: 1 }, value => { network.concurrency = value; queueSave('network'); }),
      toggleRow('校验 SHA1', '下载完成后校验文件完整性。', network.verifySha1, value => { network.verifySha1 = value; queueSave('network'); }),
      toggleRow('离线缓存', '复用已下载的资源文件。', network.offlineCache, value => { network.offlineCache = value; queueSave('network'); }),
      toggleRow('P2P 加速', '从其他玩家节点获取资源分片。', network.p2pEnabled, value => { network.p2pEnabled = value; queueSave('network'); }),
      numberRow('P2P 限速', '以 KB/s 为单位，0 表示不限速。', network.p2pSpeedLimitKbps, { min: 0, max: 102400, step: 64 }, value => { network.p2pSpeedLimitKbps = value; queueSave('network'); })
    ]);
    addSection('代理', [
      selectRow('代理模式', '自定义模式下使用下方填写的代理地址。', [['system', '跟随系统'], ['direct', '直连'], ['custom', '自定义']], network.proxyMode, value => { network.proxyMode = value; queueSave('network'); }),
      textRow('代理地址', '支持 http 与 socks5 协议。', network.proxyUrl, value => { network.proxyUrl = value; queueSave('network'); }, { wide: true, hint: 'http://127.0.0.1:7890' })
    ]);
    addSection('联机', [
      toggleRow('允许直接连接', '在多人游戏列表中接受直接输入的服务器地址。', servers.directConnect, value => { servers.directConnect = value; queueSave('servers'); }),
      toggleRow('同步收藏服务器', '把收藏的服务器写入当前实例。', servers.syncFavorites, value => { servers.syncFavorites = value; queueSave('servers'); }),
      toggleRow('内置服务端', '启动游戏时同时拉起本地服务端，供局域网联机。', servers.builtInServer, value => { servers.builtInServer = value; queueSave('servers'); }),
      numberRow('内置服务端内存', '以 MB 为单位分配给内置服务端。', servers.builtInServerMemoryMb, { min: 512, max: 32768, step: 256 }, value => { servers.builtInServerMemoryMb = value; queueSave('servers'); }),
      textRow('认证服务器地址', '用于外置登录的 Yggdrasil API 根地址。', servers.authServerUrl, value => { servers.authServerUrl = value; queueSave('servers'); }, { wide: true, hint: 'https://auth.example.com/api/yggdrasil' })
    ]);
    return fragment;
  }

  if (name === 'update') {
    const updates = groupValues('updates');
    const backup = groupValues('backup');
    addSection('启动器更新', [
      selectRow('更新通道', '测试通道会提前收到新功能，也可能包含未修复的问题。', [['stable', '稳定版'], ['beta', '测试版']], updates.channel, value => { updates.channel = value; queueSave('updates'); }),
      selectRow('检查频率', '启动器在后台检查新版本的间隔。', [['always', '每次启动'], ['daily', '每天'], ['weekly', '每周'], ['never', '从不']], updates.checkFrequency, value => { updates.checkFrequency = value; queueSave('updates'); }),
      toggleRow('自动检查更新', '关闭后仅能手动检测。', updates.autoCheck, value => { updates.autoCheck = value; queueSave('updates'); }),
      textRow('快捷启动参数', '通过命令行快速启动时附加的参数。', updates.quickLaunchShortcut, value => { updates.quickLaunchShortcut = value; queueSave('updates'); }, { wide: true, hint: '--instance <id>' })
    ]);
    addSection('备份', [
      selectRow('备份周期', '自动备份实例配置与世界存档。', [['off', '关闭'], ['daily', '每天'], ['weekly', '每周'], ['on-exit', '退出时']], backup.cycle, value => { backup.cycle = value; queueSave('backup'); }),
      numberRow('保留份数', '超出数量后自动清理最旧的备份。', backup.retentionCount, { min: 1, max: 100, step: 1 }, value => { backup.retentionCount = value; queueSave('backup'); }),
      toggleRow('自动清理', '按保留份数删除旧备份。', backup.cleanup, value => { backup.cleanup = value; queueSave('backup'); }),
      checkGroupRow('备份内容', BACKUP_ITEMS, Array.isArray(backup.include) ? backup.include : [], values => { backup.include = values; queueSave('backup'); })
    ]);
    return fragment;
  }

  return fragment;
}

/* ------------------------------ 壁纸选择 ------------------------------ */

const WALLPAPER_MAX_BYTES = 15 * 1024 * 1024;
const WALLPAPER_MAX_EDGE = 2560;
let wallpaperMeta = null;

function isLocalWallpaper(value) {
  return typeof value === 'string' && value.startsWith('data:image/');
}

function formatSize(bytes) {
  const number = Number(bytes || 0);
  if (number >= 1024 * 1024) return `${(number / (1024 * 1024)).toFixed(1)} MB`;
  if (number >= 1024) return `${Math.round(number / 1024)} KB`;
  return `${number} B`;
}

function dataUrlBytes(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return 0;
  return Math.round(((dataUrl.length - comma - 1) * 3) / 4);
}

function loadWallpaperImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('无法读取这张图片，请换一张试试'));
    };
    image.src = objectUrl;
  });
}

async function compressWallpaper(file) {
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/avif'];
  if (!file || !allowed.includes(file.type)) throw new Error('请选择 JPG、PNG、WebP 或 AVIF 图片');
  if (file.size > WALLPAPER_MAX_BYTES) throw new Error('图片超过 15 MB，请压缩后再选择');
  const image = await loadWallpaperImage(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) throw new Error('图片尺寸无效，请换一张试试');
  const scale = Math.min(1, WALLPAPER_MAX_EDGE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('当前浏览器无法处理这张图片');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  let mime = 'image/webp';
  let quality = 0.88;
  let dataUrl = canvas.toDataURL(mime, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mime = 'image/jpeg';
    dataUrl = canvas.toDataURL(mime, quality);
  }
  let bytes = dataUrlBytes(dataUrl);
  while (bytes > 2.4 * 1024 * 1024 && quality > 0.55) {
    quality -= 0.07;
    dataUrl = canvas.toDataURL(mime, quality);
    bytes = dataUrlBytes(dataUrl);
  }
  return {
    dataUrl,
    bytes,
    width,
    height,
    name: file.name || '本地图片',
    resized: scale < 1
  };
}

function wallpaperRow(appearance, { onApply, onEnsureImage }) {
  const node = row('壁纸图片', '拖入图片、点击选择，或填写图片链接；选择本地图片会自动启用自定义图片背景。');
  node.classList.add('settings-row-block', 'wallpaper-row');
  const control = node.querySelector('.row-control');
  control.innerHTML = `
    <div class="wallpaper-picker">
      <div class="wallpaper-preview" data-role="wallpaper-preview"></div>
      <div class="wallpaper-fields">
        <div class="wallpaper-dropzone" data-role="wallpaper-drop" role="button" tabindex="0" aria-label="选择或拖入壁纸图片">
          <span class="wallpaper-drop-icon">${icon('upload')}</span>
          <span class="wallpaper-drop-text">
            <strong>拖入图片，或点击选择</strong>
            <span>支持 JPG / PNG / WebP，也可以直接粘贴图片</span>
          </span>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden data-role="wallpaper-file">
        </div>
        <div class="wallpaper-url-row">
          <input class="text-control" type="url" data-role="wallpaper-url" aria-label="壁纸图片地址" autocomplete="off" spellcheck="false">
          <button class="ghost-button" type="button" data-role="wallpaper-url-apply">使用链接</button>
        </div>
        <div class="wallpaper-status-row">
          <span class="wallpaper-status" data-role="wallpaper-status"></span>
          <button class="wallpaper-clear" type="button" data-role="wallpaper-clear" hidden>${icon('close')}<span>清除</span></button>
        </div>
        <p class="wallpaper-error" data-role="wallpaper-error" role="alert" hidden></p>
      </div>
    </div>`;

  const picker = control.querySelector('.wallpaper-picker');
  const preview = control.querySelector('[data-role="wallpaper-preview"]');
  const dropzone = control.querySelector('[data-role="wallpaper-drop"]');
  const fileInput = control.querySelector('[data-role="wallpaper-file"]');
  const urlInput = control.querySelector('[data-role="wallpaper-url"]');
  const urlApply = control.querySelector('[data-role="wallpaper-url-apply"]');
  const status = control.querySelector('[data-role="wallpaper-status"]');
  const clearButton = control.querySelector('[data-role="wallpaper-clear"]');
  const errorNode = control.querySelector('[data-role="wallpaper-error"]');
  let busy = false;

  const showError = message => {
    errorNode.textContent = message;
    errorNode.hidden = !message;
  };

  const paintPreview = () => {
    const value = appearance.backgroundImage || '';
    preview.replaceChildren();
    if (!value) {
      const empty = document.createElement('div');
      empty.className = 'wallpaper-preview-empty';
      empty.innerHTML = `${icon('image')}<span>还没有选择自定义壁纸</span>`;
      preview.appendChild(empty);
      return;
    }
    const image = document.createElement('img');
    image.alt = '当前壁纸预览';
    image.decoding = 'async';
    image.src = value;
    image.addEventListener('error', () => {
      preview.replaceChildren();
      const empty = document.createElement('div');
      empty.className = 'wallpaper-preview-empty';
      empty.innerHTML = `${icon('image')}<span>图片无法加载，请检查地址</span>`;
      preview.appendChild(empty);
    });
    preview.appendChild(image);
  };

  const paintStatus = () => {
    const value = appearance.backgroundImage || '';
    if (!value) {
      status.textContent = '当前使用默认壁纸';
      clearButton.hidden = true;
      return;
    }
    clearButton.hidden = false;
    if (isLocalWallpaper(value)) {
      const meta = wallpaperMeta && wallpaperMeta.dataUrl === value ? wallpaperMeta : null;
      const parts = ['本地图片'];
      if (meta?.name) parts.push(meta.name);
      if (meta?.bytes) parts.push(formatSize(meta.bytes));
      if (meta?.width && meta?.height) parts.push(`${meta.width}×${meta.height}`);
      status.textContent = parts.join(' · ');
      return;
    }
    status.textContent = '当前使用图片链接';
  };

  const applyValue = value => {
    showError('');
    paintPreview();
    paintStatus();
    onApply(value);
  };

  const handleFile = async file => {
    if (!file || busy) return;
    busy = true;
    showError('');
    dropzone.classList.add('is-busy');
    status.textContent = '正在处理图片…';
    try {
      const result = await compressWallpaper(file);
      wallpaperMeta = result;
      appearance.backgroundImage = result.dataUrl;
      onEnsureImage();
      urlInput.value = '';
      setFieldHint(urlInput, '当前使用本地图片，粘贴新链接可替换');
      paintPreview();
      paintStatus();
      onApply(result.dataUrl);
    } catch (error) {
      showError(error.message);
      paintStatus();
    } finally {
      busy = false;
      dropzone.classList.remove('is-busy');
      fileInput.value = '';
    }
  };

  const applyUrl = () => {
    const value = urlInput.value.trim();
    if (!value) {
      showError('请先填写图片地址');
      urlInput.focus();
      return;
    }
    if (!/^https?:\/\//i.test(value) && !value.startsWith('/')) {
      showError('图片地址需要以 http:// 或 https:// 开头');
      urlInput.focus();
      return;
    }
    wallpaperMeta = null;
    appearance.backgroundImage = value;
    onEnsureImage();
    applyValue(value);
  };

  const initial = appearance.backgroundImage || '';
  const local = isLocalWallpaper(initial);
  urlInput.value = local ? '' : initial;
  setFieldHint(urlInput, local ? '当前使用本地图片，粘贴新链接可替换' : '或粘贴图片链接 https://...');
  paintPreview();
  paintStatus();

  dropzone.addEventListener('click', event => {
    if (event.target === fileInput) return;
    if (!busy) fileInput.click();
  });
  dropzone.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!busy) fileInput.click();
  });
  fileInput.addEventListener('change', () => handleFile(fileInput.files?.[0]));

  for (const name of ['dragenter', 'dragover']) {
    picker.addEventListener(name, event => {
      if (!event.dataTransfer?.types?.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      dropzone.classList.add('is-dragover');
    });
  }
  picker.addEventListener('dragleave', event => {
    if (event.relatedTarget && picker.contains(event.relatedTarget)) return;
    dropzone.classList.remove('is-dragover');
  });
  picker.addEventListener('drop', event => {
    if (!event.dataTransfer?.files?.length) return;
    event.preventDefault();
    dropzone.classList.remove('is-dragover');
    const file = [...event.dataTransfer.files].find(item => item.type.startsWith('image/')) || event.dataTransfer.files[0];
    handleFile(file);
  });
  node.addEventListener('paste', event => {
    const files = [...(event.clipboardData?.files || [])];
    const image = files.find(file => file.type.startsWith('image/'));
    if (!image) return;
    event.preventDefault();
    handleFile(image);
  });

  urlApply.addEventListener('click', applyUrl);
  urlInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
      event.preventDefault();
      applyUrl();
    }
  });
  urlInput.addEventListener('change', () => {
    const value = urlInput.value.trim();
    if (!value) return;
    if (value === (appearance.backgroundImage || '')) return;
    applyUrl();
  });

  clearButton.addEventListener('click', () => {
    wallpaperMeta = null;
    showError('');
    appearance.backgroundImage = '';
    urlInput.value = '';
    setFieldHint(urlInput, '或粘贴图片链接 https://...');
    paintPreview();
    paintStatus();
    onApply('');
  });

  return node;
}

/* ------------------------------ 控件 ------------------------------ */

function row(label, desc) {
  const node = document.createElement('div');
  node.className = 'settings-row';
  node.innerHTML = `<div class="row-text"><div class="row-label">${escapeHtml(label)}</div>${desc ? `<div class="row-desc">${escapeHtml(desc)}</div>` : ''}</div><div class="row-control"></div>`;
  return node;
}

function toggleRow(label, desc, checked, onChange) {
  const node = row(label, desc);
  const control = node.querySelector('.row-control');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `switch ${checked ? 'is-on' : ''}`;
  button.setAttribute('role', 'switch');
  button.setAttribute('aria-checked', String(Boolean(checked)));
  button.addEventListener('click', () => {
    const next = !button.classList.contains('is-on');
    button.classList.toggle('is-on', next);
    button.setAttribute('aria-checked', String(next));
    onChange(next);
  });
  control.appendChild(button);
  return node;
}

function selectRow(label, desc, options, value, onChange) {
  const node = row(label, desc);
  const select = document.createElement('select');
  select.className = 'select-control';
  for (const [key, text] of options) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = text;
    if (key === value) option.selected = true;
    select.appendChild(option);
  }
  select.addEventListener('change', () => onChange(select.value));
  node.querySelector('.row-control').appendChild(select);
  return node;
}

function textRow(label, desc, value, onChange, { wide = false, textarea = false, hint = '' } = {}) {
  const node = row(label, desc);
  const control = node.querySelector('.row-control');
  let input;
  if (textarea) {
    input = document.createElement('textarea');
    input.rows = 2;
    input.className = `text-control${wide ? ' wide' : ''}`;
  } else {
    input = document.createElement('input');
    input.type = 'text';
    input.className = `text-control${wide ? ' wide' : ''}`;
  }
  input.value = value ?? '';
  setFieldHint(input, hint);
  input.addEventListener('input', () => onChange(input.value));
  control.appendChild(input);
  return node;
}

function numberRow(label, desc, value, { min = 0, max = 999999, step = 1 } = {}, onChange) {
  const node = row(label, desc);
  const input = document.createElement('input');
  input.type = 'number';
  input.className = 'number-control';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = value ?? min;
  input.addEventListener('change', () => {
    const next = Math.min(max, Math.max(min, Number(input.value) || min));
    input.value = String(next);
    onChange(next);
  });
  node.querySelector('.row-control').appendChild(input);
  return node;
}

function colorRow(label, desc, value, onChange) {
  const node = row(label, desc);
  const control = node.querySelector('.row-control');
  const input = document.createElement('input');
  input.type = 'color';
  input.className = 'color-control';
  input.value = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#48bdfb';
  const text = document.createElement('span');
  text.className = 'color-value';
  text.textContent = input.value.toUpperCase();
  input.addEventListener('input', () => {
    text.textContent = input.value.toUpperCase();
    onChange(input.value);
  });
  control.append(input, text);
  return node;
}

function checkGroupRow(label, items, selected, onChange) {
  const node = document.createElement('div');
  node.className = 'settings-row settings-row-block';
  node.innerHTML = `<div class="row-text"><div class="row-label">${escapeHtml(label)}</div></div>`;
  const control = document.createElement('div');
  control.className = 'check-group';
  const state = new Set(selected);
  for (const [key, text] of items) {
    const labelNode = document.createElement('label');
    labelNode.className = 'check-chip';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = state.has(key);
    input.addEventListener('change', () => {
      if (input.checked) state.add(key);
      else state.delete(key);
      onChange([...state]);
    });
    const span = document.createElement('span');
    span.textContent = text;
    labelNode.append(input, span);
    control.appendChild(labelNode);
  }
  node.appendChild(control);
  return node;
}
export const render = renderSettings;
