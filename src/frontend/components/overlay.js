import { icon } from '../icons.js';

let activePopover = null;
let activeModal = null;

export function closeOverlays() {
  if (activePopover) {
    activePopover.remove();
    activePopover = null;
  }
  if (activeModal) {
    const current = activeModal;
    activeModal = null;
    if (typeof current.close === 'function') current.close();
    else current.backdrop.remove();
  }
  document.querySelectorAll('.publish-sheet.is-open').forEach(node => node.classList.remove('is-open'));
}

function anchorRect(anchor) {
  if (!anchor) return { left: window.innerWidth / 2, top: window.innerHeight / 2, right: window.innerWidth / 2, bottom: window.innerHeight / 2, width: 0, height: 0 };
  if (anchor.rect) return anchor.rect;
  return anchor.getBoundingClientRect();
}

function placeBox(box, rect, placement = 'bottom-start', gap = 10) {
  const width = box.offsetWidth;
  const height = box.offsetHeight;
  const pad = 12;
  const maxX = Math.max(pad, window.innerWidth - width - pad);
  const maxY = Math.max(pad, window.innerHeight - height - pad);

  const vertical = placement.split('-')[0];
  const horizontal = placement.split('-')[1] || 'start';
  let top;
  let left;

  if (placement === 'right' || placement === 'left') {
    left = placement === 'right' ? rect.right + gap : rect.left - width - gap;
    top = rect.top;
    if (left + width > window.innerWidth - pad) left = rect.left - width - gap;
    if (left < pad) left = Math.min(maxX, rect.right + gap);
  } else {
    top = vertical === 'top' ? rect.top - height - gap : rect.bottom + gap;
    if (vertical === 'top' && top < pad) top = Math.min(maxY, rect.bottom + gap);
    if (vertical !== 'top' && top > maxY) top = Math.max(pad, rect.top - height - gap);
    if (horizontal === 'end') left = rect.right - width;
    else if (horizontal === 'center') left = rect.left + rect.width / 2 - width / 2;
    else left = rect.left;
  }

  box.style.left = `${Math.min(maxX, Math.max(pad, left))}px`;
  box.style.top = `${Math.min(maxY, Math.max(pad, top))}px`;
}

export function popover(anchor, builder, options = {}) {
  if (!options.stack) closeOverlays();
  else {
    document.querySelectorAll('.popover.is-sub').forEach(node => node.remove());
  }
  const box = document.createElement('div');
  if (options.stack) box.classList.add('is-sub');
  box.className = `popover ${options.className || ''}`.trim();
  box.setAttribute('role', 'menu');
  const close = () => {
    box.remove();
    if (activePopover === box) activePopover = null;
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey);
  };
  builder(box, close);
  document.body.appendChild(box);
  placeBox(box, anchorRect(anchor), options.placement || 'bottom-start', options.gap ?? 10);
  activePopover = box;

  function outside(event) {
    if (!box.contains(event.target) && !(anchor && anchor.contains && anchor.contains(event.target))) close();
  }
  function onKey(event) {
    if (event.key === 'Escape') close();
  }
  setTimeout(() => {
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey);
  }, 0);
  return box;
}

export function modal(builder, options = {}) {
  closeOverlays();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const panel = document.createElement('div');
  panel.className = 'modal-panel';
  backdrop.appendChild(panel);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.remove();
    if (activeModal?.backdrop === backdrop) activeModal = null;
    if (typeof options.onClose === 'function') options.onClose();
  };
  builder(panel, close);
  if (options.dismissible !== false) {
    backdrop.addEventListener('pointerdown', event => {
      if (event.target === backdrop) close();
    });
  }
  document.body.appendChild(backdrop);
  activeModal = { backdrop, close };
  return panel;
}

export function menuItem(label, { selected = false, icon = '', onClick = null } = {}) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'menu-item';
  item.innerHTML = `${icon}<span>${label}</span>${selected ? `<span class="menu-check">${icon('check')}</span>` : ''}`;
  if (onClick) item.addEventListener('click', onClick);
  return item;
}
