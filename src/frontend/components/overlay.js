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
  panel.className = `modal-panel${options.size ? ` modal-${options.size}` : ''}${options.className ? ` ${options.className}` : ''}`.trim();
  panel.setAttribute('role', options.role || 'dialog');
  panel.setAttribute('aria-modal', 'true');
  if (options.label) panel.setAttribute('aria-label', options.label);
  panel.tabIndex = -1;
  backdrop.appendChild(panel);
  let closed = false;
  let cleanupDrag = null;
  let keyHandler = null;
  let resizeHandler = null;
  const close = () => {
    if (closed) return;
    closed = true;
    panel.removeAttribute('data-dragging');
    backdrop.remove();
    if (activeModal?.backdrop === backdrop) activeModal = null;
    if (cleanupDrag) cleanupDrag();
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    if (typeof options.onClose === 'function') options.onClose();
  };
  builder(panel, close);

  if (options.draggable && !window.matchMedia('(max-width: 700px)').matches) {
    cleanupDrag = enableModalDrag(panel);
    resizeHandler = () => {
      if (panel.style.position !== 'fixed') return;
      const rect = panel.getBoundingClientRect();
      const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - rect.width - 8));
      const top = Math.min(Math.max(8, rect.top), Math.max(8, window.innerHeight - Math.min(rect.height, window.innerHeight - 16) - 8));
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
    };
    window.addEventListener('resize', resizeHandler);
  }

  const allowBackdropClose = options.dismissible !== false && !options.preventBackdropClose;
  if (allowBackdropClose) {
    backdrop.addEventListener('pointerdown', event => {
      if (event.target === backdrop) close();
    });
  }
  if (options.dismissible !== false) {
    keyHandler = event => {
      if (event.key !== 'Escape' || options.preventBackdropClose) return;
      if (activeModal?.backdrop !== backdrop) return;
      event.preventDefault();
      close();
    };
    document.addEventListener('keydown', keyHandler);
  }
  document.body.appendChild(backdrop);
  activeModal = { backdrop, close };
  requestAnimationFrame(() => {
    if (!closed) panel.focus({ preventScroll: true });
  });
  return panel;
}

function enableModalDrag(panel) {
  let active = false;
  let startX = 0;
  let startY = 0;
  let originLeft = 0;
  let originTop = 0;
  let width = 0;
  let height = 0;

  const isHandle = target => target instanceof Element && Boolean(target.closest('[data-drag-handle], .modal-head, .task-dialog-header'));
  const isInteractive = target => target instanceof Element && Boolean(target.closest('button, a, input, select, textarea, [data-no-drag]'));

  const onMove = event => {
    if (!active) return;
    const left = originLeft + (event.clientX - startX);
    const top = originTop + (event.clientY - startY);
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    const maxTop = Math.max(8, window.innerHeight - Math.min(height, window.innerHeight - 16) - 8);
    panel.style.left = `${Math.min(maxLeft, Math.max(8, left))}px`;
    panel.style.top = `${Math.min(maxTop, Math.max(8, top))}px`;
  };
  const onUp = () => {
    if (!active) return;
    active = false;
    panel.removeAttribute('data-dragging');
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onUp);
  };
  const onDown = event => {
    if (event.button !== undefined && event.button !== 0) return;
    if (!isHandle(event.target) || isInteractive(event.target)) return;
    const rect = panel.getBoundingClientRect();
    active = true;
    startX = event.clientX;
    startY = event.clientY;
    originLeft = rect.left;
    originTop = rect.top;
    width = rect.width;
    height = rect.height;
    panel.style.position = 'fixed';
    panel.style.margin = '0';
    panel.style.left = `${rect.left}px`;
    panel.style.top = `${rect.top}px`;
    panel.style.width = `${rect.width}px`;
    panel.style.maxHeight = `calc(100dvh - 16px)`;
    panel.setAttribute('data-dragging', 'true');
    event.preventDefault();
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
    document.addEventListener('pointercancel', onUp);
  };
  panel.addEventListener('pointerdown', onDown);
  return () => {
    onUp();
    panel.removeEventListener('pointerdown', onDown);
  };
}

export function menuItem(label, { selected = false, icon = '', onClick = null } = {}) {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = 'menu-item';
  item.innerHTML = `${icon}<span>${label}</span>${selected ? `<span class="menu-check">${icon('check')}</span>` : ''}`;
  if (onClick) item.addEventListener('click', onClick);
  return item;
}
