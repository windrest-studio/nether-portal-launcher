import { assetIconUrl } from '../icons.js';

const BLOCK_ICONS = Object.freeze({
  release: 'grass',
  snapshot: 'dirt',
  candidate: 'commandBlock',
  ancient: 'cobblestone'
});

const BLOCK_LABELS = Object.freeze({
  release: '正式版',
  snapshot: '快照',
  candidate: '预发布或候选版',
  ancient: '远古版本'
});

const ANCIENT_ID = /^(?:[abc]\d|inf-|in-|classic|indev)/i;
const CANDIDATE_ID = /(?:^|[-_.\s])(?:pre(?:[-_.\s]?release)?|rc)(?:[-_.\s]?\d+)?(?=$|[-_.\s])|(?:pre-release|release candidate)/i;
const SNAPSHOT_ID = /^\d{2}w\d{2}[a-z]$|snapshot/i;

// 预发布与候选版在 Mojang 清单里也标成 snapshot，先按版本号识别，再落到快照判断。
export function versionKind(version) {
  const meta = typeof version === 'string' ? { id: version } : version || {};
  const id = String(meta.id || '');
  const type = String(meta.type || '').toLowerCase();
  if (type === 'old_alpha' || type === 'old_beta' || type === 'classic' || ANCIENT_ID.test(id)) return 'ancient';
  if (CANDIDATE_ID.test(id)) return 'candidate';
  if (type === 'snapshot' || SNAPSHOT_ID.test(id)) return 'snapshot';
  return 'release';
}

export function versionBlockIcon(version) {
  return BLOCK_ICONS[versionKind(version)];
}

export function versionBlockUrl(version) {
  return assetIconUrl(versionBlockIcon(version));
}

export function versionIconMarkup(version) {
  const kind = versionKind(version);
  const label = BLOCK_LABELS[kind];
  return `<img class="block-icon" src="${assetIconUrl(BLOCK_ICONS[kind])}" alt="" aria-label="${label}" title="${label}">`;
}