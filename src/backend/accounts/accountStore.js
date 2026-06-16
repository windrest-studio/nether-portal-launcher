import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { ensureDirectory, readJsonFile, writeJsonFile, fileExists } from '../storage/projectPaths.js';
import { encryptJson, decryptJson } from '../crypto/tokenVault.js';
import { ACCOUNTS_FILE } from '../../shared/constants.js';
import { createOfflineAccount } from './offlineAccount.js';
import { authenticateYggdrasil } from './yggdrasilAuth.js';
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
      accounts: this.accounts.map(({ accessToken, refreshToken, ...publicAccount }) => ({ ...publicAccount, tokenStatus: accessToken ? 'stored' : 'missing' }))
    };
  }

  getSelectedAccount() {
    return this.accounts.find(account => account.id === this.selectedAccountId) || null;
  }

  async selectAccount(id) {
    if (!this.accounts.some(account => account.id === id)) throw new Error('Account does not exist');
    this.selectedAccountId = id;
    await this.save();
    return this.listPublic();
  }

  async addOffline(name, skin = null, model = 'steve') {
    const account = createOfflineAccount(name, skin, model);
    this.accounts.push(account);
    if (!this.selectedAccountId) this.selectedAccountId = account.id;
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

  async removeAccount(id) {
    this.accounts = this.accounts.filter(account => account.id !== id);
    if (this.selectedAccountId === id) this.selectedAccountId = this.accounts[0]?.id || '';
    await this.save();
    return this.listPublic();
  }
}
