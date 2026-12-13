export function parseExcludeList(text) {
  return text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map(line => line.replace(/^\.\//, '').replace(/\/+$/, ''));
}

export function isExcluded(relativePath, patterns) {
  const path = relativePath.replace(/\\/g, '/').replace(/^\.\//, '');
  return patterns.some(pattern => path === pattern || path.startsWith(`${pattern}/`));
}

export function selectIncluded(paths, patterns) {
  return paths.filter(path => !isExcluded(path, patterns));
}
