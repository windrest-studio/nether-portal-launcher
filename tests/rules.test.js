import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedByRules } from '../src/backend/minecraft/ruleEvaluator.js';
import { resolveArgumentList, replaceArgumentVariables } from '../src/backend/minecraft/argumentBuilder.js';

test('Minecraft rule evaluator applies last matching rule', () => {
  const context = { os: { name: 'windows', arch: 'x86_64', version: '10' }, features: {} };
  assert.equal(allowedByRules([{ action: 'allow' }, { action: 'disallow', os: { name: 'windows' } }], context), false);
  assert.equal(allowedByRules([{ action: 'disallow' }, { action: 'allow', os: { name: 'windows' } }], context), true);
});

test('argument builder resolves conditional objects and variables', () => {
  const context = { os: { name: 'linux', arch: 'x86_64', version: '' }, features: {} };
  const args = resolveArgumentList(['--username', '${auth_player_name}', { rules: [{ action: 'allow', os: { name: 'linux' } }], value: ['--linux'] }], '', context);
  assert.deepEqual(replaceArgumentVariables(args, { auth_player_name: 'Gina' }), ['--username', 'Gina', '--linux']);
});
