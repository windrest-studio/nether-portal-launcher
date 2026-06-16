import { OS_NAMES } from '../../shared/constants.js';

export function currentRuleContext() {
  return {
    os: {
      name: OS_NAMES[process.platform] || process.platform,
      arch: process.arch === 'x64' ? 'x86_64' : process.arch,
      version: process.release?.name || ''
    },
    features: {}
  };
}

function osMatches(ruleOs, contextOs) {
  if (!ruleOs) return true;
  if (ruleOs.name && ruleOs.name !== contextOs.name) return false;
  if (ruleOs.arch && ruleOs.arch !== contextOs.arch) return false;
  if (ruleOs.version) {
    const regex = new RegExp(ruleOs.version);
    if (!regex.test(contextOs.version)) return false;
  }
  return true;
}

export function allowedByRules(rules = [], context = currentRuleContext()) {
  if (!Array.isArray(rules) || rules.length === 0) return true;
  let allowed = false;
  for (const rule of rules) {
    const matchesOs = osMatches(rule.os, context.os);
    const features = rule.features || {};
    const matchesFeatures = Object.entries(features).every(([key, value]) => context.features[key] === value);
    if (matchesOs && matchesFeatures) allowed = rule.action === 'allow';
  }
  return allowed;
}

export function nativeClassifierKey() {
  return OS_NAMES[process.platform] || process.platform;
}
