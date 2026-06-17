import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveEnvironment, previewEnvironment, diffEnvironment } from '../src/backend/environment/environmentResolver.js';

test('environment resolver applies priority and masks secrets in previews', () => {
  const env = resolveEnvironment({ includeSystem: false, global: { A: '1', TOKEN_VALUE: 'alpha' }, instance: { A: '2' }, custom: { B: '3' } });
  assert.deepEqual(env, { A: '2', TOKEN_VALUE: 'alpha', B: '3' });
  assert.equal(previewEnvironment(env).find(item => item.key === 'TOKEN_VALUE').value, '••••••••');
  assert.equal(diffEnvironment({ A: '0' }, env).find(item => item.key === 'A').after, '2');
});
