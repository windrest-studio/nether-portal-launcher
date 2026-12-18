// 图标按分类目录存放：本地素材表先命中；未命中时再走下方定义库兜底。
// 五个标签页图标位于 navigation/ 目录。
const assetIcons = Object.freeze({
  home: 'navigation/home.svg',
  download: 'navigation/download.svg',
  manage: 'navigation/manage.svg',
  community: 'navigation/community.svg',
  settings: 'navigation/settings.svg',
  // 操作与通用图标
  search: 'actions/search.svg',
  filter: 'actions/filter.svg',
  link: 'actions/link.svg',
  close: 'actions/close.svg',
  refresh: 'actions/refresh.svg',
  play: 'actions/play.svg',
  pause: 'actions/pause.svg',
  terminal: 'actions/terminal.svg',
  clock: 'actions/clock.svg',
  upload: 'actions/upload.svg',
  trash: 'actions/trash.svg',
  world: 'actions/globe.svg',
  mod: 'actions/plugin.svg',
  copy: 'actions/copy.svg',
  network: 'actions/globe.svg',
  info: 'actions/info.svg',
  eye: 'actions/eye.svg',
  menu: 'actions/menu.svg',
  more: 'actions/more.svg',
  share: 'actions/share.svg',
  edit: 'actions/edit.svg',
  lock: 'actions/lock.svg',
  code: 'actions/code.svg',
  // 内容与品牌素材
  plus: 'content/plus.svg',
  triangle: 'content/triangle.svg',
  at: 'content/at.svg',
  hashtag: 'content/hashtag.svg',
  image: 'content/image.svg',
  check: 'content/check.svg',
  heart: 'content/heart.svg',
  comment: 'content/comment.svg',
  logo: 'brand/brand.svg',
  // 版本与实例方块
  grass: 'blocks/grass.png',
  dirt: 'blocks/dirt.png',
  commandBlock: 'blocks/command-block.png',
  cobblestone: 'blocks/cobblestone.png'
});

// 本地素材未覆盖时的定义库兜底（线稿路径，随 currentColor 着色）。
const definitions = {
  chevronDown: ['Open', 'm6 9 6 6 6-6'],
  stop: ['Stop', 'M7 7h10v10H7Z'],
  account: ['Account', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0'],
  skin: ['Skin', 'M7 4h10l2 5-3 2v9H8v-9L5 9Z'],
  java: ['Java', 'M8 18h8M9 14h6M10 10c4-2 4-4 1-6M14 10c4-2 4-4 1-6M7 20h10'],
  memory: ['Memory', 'M7 7h10v10H7ZM4 9h3M4 15h3M17 9h3M17 15h3M9 4v3M15 4v3M9 17v3M15 17v3'],
  window: ['Window', 'M4 5h16v14H4Zm0 4h16'],
  language: ['Language', 'M4 5h9M8.5 5v3M6 8c1 3 4 6 8 7M13 8c-1 4-4 7-9 8M14 19l4-9 4 9m-6-3h4'],
  backup: ['Backup', 'M5 12a7 7 0 0 1 13.6-2M19 5v5h-5M19 12a7 7 0 0 1-13.6 2M5 19v-5h5'],
  shield: ['Security', 'M12 3 20 6v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6Z'],
  server: ['Server', 'M5 5h14v6H5Zm0 8h14v6H5Zm3-5h.01M8 16h.01'],
  package: ['Package', 'm12 3 8 4.5v9L12 21l-8-4.5v-9Zm0 0v9m8-4.5-8 4.5-8-4.5'],
  shader: ['Shader', 'M4 18c4-6 12-6 16 0M6 14c3-4 9-4 12 0M9 10h6M12 4v3'],
  folder: ['Folder', 'M3 6h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'],
  keyboard: ['Keyboard', 'M4 7h16v10H4Zm3 3h.01M10 10h.01M13 10h.01M16 10h.01M7 14h10'],
  spark: ['Spark', 'M12 3l2 6 6 3-6 2-2 7-2-7-6-2 6-3Zm7 1 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z'],
  speed: ['Speed', 'M4 14a8 8 0 1 1 16 0M12 14l5-5M8 20h8'],
  hourglass: ['Waiting', 'M7 4h10M7 20h10M8 4c0 4 8 4 8 8s-8 4-8 8'],
  fail: ['Failed', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-3-12 6 6m0-6-6 6']
};

// 模组加载器本地素材：缺品牌图的加载器回退到拼图块通用图标。
const loaderLogos = Object.freeze({
  fabric: 'loaders/fabric.png',
  forge: 'loaders/forge.png',
  neoforge: 'loaders/quilt.png',
  quilt: 'loaders/quilt.png'
});

function escapeAttribute(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export function icon(name, options = {}) {
  const label = escapeAttribute(options.label || name);
  if (assetIcons[name]) return `<img class="icon icon-img" src="/assets/icons/${assetIcons[name]}" alt="" role="img" aria-label="${label}">`;
  const [title, ...paths] = definitions[name] || definitions.package;
  const fallbackLabel = escapeAttribute(options.label || title);
  return `<svg class="icon" viewBox="0 0 24 24" role="img" aria-label="${fallbackLabel}">${paths.map(path => `<path d="${path}"/>`).join('')}</svg>`;
}

export function iconNames() {
  return Object.freeze([...Object.keys(assetIcons), ...Object.keys(definitions)]);
}

export function hasIcon(name) {
  return Boolean(assetIcons[name] || definitions[name]);
}

export function assetIconUrl(name) {
  return assetIcons[name] ? `/assets/icons/${assetIcons[name]}` : '';
}

export function loaderLogoUrl(loader) {
  return loaderLogos[loader] ? `/assets/icons/${loaderLogos[loader]}` : '';
}
