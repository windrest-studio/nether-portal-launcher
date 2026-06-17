import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptJson, decryptJson, constantTimeTextEquals } from '../src/backend/crypto/tokenVault.js';

test('vault encrypts and decrypts JSON payloads', () => {
  const passphrase = 'correct horse battery staple';
  const vault = encryptJson({ token: 'secret', nested: { ok: true } }, passphrase);
  assert.notEqual(vault.data.includes('secret'), true);
  assert.deepEqual(decryptJson(vault, passphrase), { token: 'secret', nested: { ok: true } });
});

test('constant-time comparison reports equality only for identical strings', () => {
  assert.equal(constantTimeTextEquals('abc', 'abc'), true);
  assert.equal(constantTimeTextEquals('abc', 'abd'), false);
});
