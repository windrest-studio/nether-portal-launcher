import { icon, assetIconUrl } from '../icons.js';

export function createNavigationMarkup(items, options = {}) {
  const activeId = options.activeId || '';
  return items.map(item => {
    const asset = assetIconUrl(item.icon);
    const glyph = asset
      ? `<span class="nav-icon" style="--icon:url('${asset}')"></span>`
      : icon(item.icon, { label: item.label });
    const active = item.id === activeId;
    return `<button class="nav-item${active ? ' is-active' : ''}" type="button" data-tab="${item.id}" aria-label="${item.label}" aria-current="${active ? 'page' : 'false'}">${glyph}</button>`;
  }).join('');
}
