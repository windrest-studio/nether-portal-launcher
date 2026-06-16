import { allowedByRules } from './ruleEvaluator.js';

function splitLegacyArguments(text) {
  if (!text) return [];
  return text.match(/(?:[^\s"]+|"[^"]*")+/g)?.map(part => part.replace(/^"|"$/g, '')) || [];
}

function pushArgument(target, value) {
  if (Array.isArray(value)) target.push(...value.map(String));
  else if (typeof value === 'string') target.push(value);
}

export function resolveArgumentList(argumentBlock, legacyText, context) {
  const output = [];
  if (Array.isArray(argumentBlock)) {
    for (const item of argumentBlock) {
      if (typeof item === 'string') output.push(item);
      else if (item && allowedByRules(item.rules, context)) pushArgument(output, item.value);
    }
  } else {
    output.push(...splitLegacyArguments(legacyText));
  }
  return output;
}

export function replaceArgumentVariables(args, variables) {
  return args.map(arg => String(arg).replace(/\$\{([^}]+)\}/g, (_, key) => variables[key] ?? ''));
}
