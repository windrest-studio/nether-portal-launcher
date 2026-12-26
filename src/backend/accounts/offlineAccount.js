import { createHash, randomUUID } from 'node:crypto';
import { requireString, nowIso } from '../../shared/validation.js';

function formatUuid(bytes) {
  bytes[6] = (bytes[6] & 0x0f) | 0x30;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Buffer.from(bytes).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function offlineUuidForName(name) {
  const value = `OfflinePlayer:${requireString(name, 'account name')}`;
  return formatUuid([...createHash('md5').update(value, 'utf8').digest()]);
}

export function createOfflineAccount(name, skin = null, model = 'steve') {
  const accountName = requireString(name, 'account name');
  if (accountName.length > 16) throw new Error('玩家名称不能超过 16 个字符');
  return {
    id: randomUUID(),
    type: 'offline',
    name: accountName,
    uuid: offlineUuidForName(accountName),
    accessToken: '0',
    refreshToken: '',
    loginMethodLabel: '离线账号',
    skin: typeof skin === 'string' && skin.trim() ? skin.trim() : null,
    model: model === 'alex' ? 'alex' : 'steve',
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
}
