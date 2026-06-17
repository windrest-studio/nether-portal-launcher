import test from 'node:test';
import assert from 'node:assert/strict';
import { offlineUuidForName, createOfflineAccount } from '../src/backend/accounts/offlineAccount.js';

test('offline account UUID is deterministic and formatted', () => {
  const first = offlineUuidForName('Steve');
  const second = offlineUuidForName('Steve');
  assert.equal(first, second);
  assert.match(first, /^[0-9a-f-]{36}$/);
});

test('offline account contains launch-ready fields', () => {
  const account = createOfflineAccount('Alex');
  assert.equal(account.type, 'offline');
  assert.equal(account.accessToken, '0');
  assert.equal(account.loginMethodLabel, '离线账号');
});
