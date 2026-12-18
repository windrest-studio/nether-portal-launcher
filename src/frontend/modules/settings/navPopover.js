import { appState, setState } from '../../state.js';
import { icon } from '../../icons.js';
import { popover } from '../../components/overlay.js';
import { SETTINGS_GROUPS } from './groups.js';

export function openSettingsNavPanel(anchor) {
  popover(anchor, (box, close) => {
    const title = document.createElement('div');
    title.className = 'settings-nav-title';
    title.textContent = '设置分类';
    box.appendChild(title);

    for (const group of SETTINGS_GROUPS) {
      const active = group.key === appState.settingsGroup;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `settings-nav-item${active ? ' is-active' : ''}`;
      button.dataset.group = group.key;
      button.innerHTML = `${icon(group.icon)}<span>${group.label}</span>${active ? `<span class="settings-nav-check">${icon('check')}</span>` : ''}`;
      button.addEventListener('click', () => {
        setState({ settingsGroup: group.key });
        document.dispatchEvent(new CustomEvent('npl:settings-group-selected', { detail: { key: group.key } }));
        close();
      });
      box.appendChild(button);
    }
  }, { placement: 'bottom-end', className: 'settings-nav-panel', gap: 8 });
}
