import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { ensureDirectory, readJsonFile, writeJsonFile, fileExists } from '../storage/projectPaths.js';
import { encryptJson, decryptJson } from '../crypto/tokenVault.js';
import { ACCOUNTS_FILE } from '../../shared/constants.js';
import { createOfflineAccount } from './offlineAccount.js';
import { authenticateYggdrasil, refreshYggdrasil, validateYggdrasil } from './yggdrasilAuth.js';
import { refreshMicrosoftAccount } from './microsoftAuth.js';
import { fetchSkinDataUrl } from './skinTexture.js';
import { nowIso } from '../../shared/validation.js';

export class AccountStore {
  constructor(config) {
    this.config = config;
    this.path = join(process.cwd(), '.runtime', ACCOUNTS_FILE);
    this.accounts = [];
    this.selectedAccountId = '';
  }

  get passphrase() {
    const value = process.env[this.config.accounts.vaultPassphraseEnv] || process.env.NPL_VAULT_PASSPHRASE || 'nether-portal-launcher-local-vault';
    return value.length >= 12 ? value : `${value}:nether-portal-launcher`;
  }

  async load() {
    await ensureDirectory(dirname(this.path));
    if (!(await fileExists(this.path))) {
      this.accounts = [];
      this.selectedAccountId = '';
      await this.save();
      return;
    }
    const vault = await readJsonFile(this.path, null);
    const data = decryptJson(vault, this.passphrase);
    this.accounts = Array.isArray(data.accounts) ? data.accounts : [];
    this.selectedAccountId = data.selectedAccountId || '';
  }

  async save() {
    await writeJsonFile(this.path, encryptJson({ accounts: this.accounts, selectedAccountId: this.selectedAccountId }, this.passphrase));
  }

  listPublic() {
    return {
      selectedAccountId: this.selectedAccountId,
      accounts: this.accounts.map(({ accessToken, refreshToken, oauthClientId, ...publicAccount }) => {
        const expired = publicAccount.expiresAt && Date.parse(publicAccount.expiresAt) <= Date.now();
        return { ...publicAccount, tokenStatus: accessToken ? (expired ? 'expired' : 'stored') : 'missing' };
      })
    };
  }

  getAccount(id) {
    return this.accounts.find(account => account.id === id) || null;
  }

  getSelectedAccount() {
    return this.getAccount(this.selectedAccountId);
  }

  async selectAccount(id) {
    if (!this.getAccount(id)) throw new Error('账号不存在');
    this.selectedAccountId = id;
    await this.save();
    return this.listPublic();
  }

  async addOffline(name, skin = null, model = 'steve') {
    let skinTexture = null;
    if (typeof skin === 'string' && skin.trim()) {
      let url;
      try { url = new URL(skin.trim()); } catch { throw new Error('皮肤贴图地址格式不正确'); }
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('皮肤贴图地址必须以 http:// 或 https:// 开头');
      skinTexture = await fetchSkinDataUrl(url.toString());
      if (!skinTexture) throw new Error('无法读取皮肤贴图，请确认地址可以直接访问 PNG 文件');
    }
    const account = createOfflineAccount(name, skinTexture, model);
    this.accounts = this.accounts.filter(item => !(item.type === 'offline' && item.uuid === account.uuid));
    this.accounts.push(account);
    this.selectedAccountId = account.id;
    await this.save();
    return this.listPublic();
  }

  async addMicrosoft(account) {
    const stored = { id: randomUUID(), ...account, updatedAt: nowIso() };
    this.accounts = this.accounts.filter(item => !(item.type === 'microsoft' && item.uuid === stored.uuid));
    this.accounts.push(stored);
    this.selectedAccountId = stored.id;
    await this.save();
    return this.listPublic();
  }

  async addYggdrasil(options) {
    const account = await authenticateYggdrasil(options);
    this.accounts = this.accounts.filter(item => !(item.type === 'yggdrasil' && item.uuid === account.uuid && item.authServerUrl === account.authServerUrl));
    this.accounts.push(account);
    this.selectedAccountId = account.id;
    await this.save();
    return this.listPublic();
  }

  async refreshAccount(id) {
    const account = this.getAccount(id);
    if (!account) throw new Error('账号不存在');
    let refreshed;
    if (account.type === 'microsoft') refreshed = await refreshMicrosoftAccount(this.config, account);
    else if (account.type === 'yggdrasil') refreshed = await refreshYggdrasil(account);
    else return this.listPublic();
    this.accounts = this.accounts.map(item => item.id === id ? refreshed : item);
    await this.save();
    return this.listPublic();
  }

  /** 启动前检查令牌：微软看过期时间提前刷新；外置登录验证失效后刷新。 */
  async ensureFreshSelectedAccount() {
    const account = this.getSelectedAccount();
    if (!account) return;
    if (account.type === 'microsoft' && account.refreshToken) {
      const expiresAt = Date.parse(account.expiresAt || '');
      if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt - 60_000) {
        await this.refreshAccount(account.id);
      }
      return;
    }
    if (account.type === 'yggdrasil' && account.accessToken && account.authServerUrl) {
      const valid = await validateYggdrasil(account);
      if (!valid) await this.refreshAccount(account.id);
    }
  }

  async removeAccount(id) {
    const existed = Boolean(this.getAccount(id));
    if (!existed) throw new Error('账号不存在');
    this.accounts = this.accounts.filter(account => account.id !== id);
    if (this.selectedAccountId === id) this.selectedAccountId = this.accounts[0]?.id || '';
    await this.save();
    return this.listPublic();
  }
}