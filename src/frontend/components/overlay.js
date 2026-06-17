import { createFocusTrap } from '../ui/focus.js';

let activeTrap = null;

export function closeOverlays() {
  if (activeTrap) {
    activeTrap.deactivate();
    activeTrap = null;
  }
  document.querySelectorAll('.popover,.modal-backdrop,.bottom-sheet,.side-sheet').forEach(node => node.remove());
}

function placeNear(anchor, box, preferred = 'bottom') {
  const rect = anchor.getBoundingClientRect();
  const width = Math.min(320, window.innerWidth - 28);
  box.style.width = `${width}px`;
  const left = Math.min(window.innerWidth - width - 14, Math.max(14, rect.left));
  const topCandidate = preferred === 'top' ? rect.top - box.offsetHeight - 10 : rect.bottom + 10;
  const top = Math.min(window.innerHeight - 240, Math.max(14, topCandidate));
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
}

export function popover(anchor, contentBuilder, options = {}) {
  closeOverlays();
  const box = document.createElement('div');
  box.className = 'popover';
  box.setAttribute('role', 'menu');
  contentBuilder(box, () => box.remove());
  document.body.appendChild(box);
  placeNear(anchor, box, options.placement || 'bottom');
  setTimeout(() => document.addEventListener('pointerdown', outside, { once: true }), 0);
  function outside(event) {
    if (!box.contains(event.target) && !anchor.contains(event.target)) box.remove();
  }
  box.addEventListener('keydown', event => { if (event.key === 'Escape') box.remove(); });
  return box;
}

export function modal(contentBuilder, options = {}) {
  closeOverlays();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const box = document.createElement('section');
  box.className = `modal ${options.size ? `modal-${options.size}` : ''}`;
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  const close = () => {
    if (activeTrap) activeTrap.deactivate();
    activeTrap = null;
    backdrop.remove();
  };
  contentBuilder(box, close);
  backdrop.appendChild(box);
  document.body.appendChild(backdrop);
  activeTrap = createFocusTrap(box, close);
  activeTrap.activate();
  backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
  return box;
}

export function bottomSheet(contentBuilder) {
  closeOverlays();
  const sheet = document.createElement('section');
  sheet.className = 'bottom-sheet';
  const close = () => sheet.remove();
  contentBuilder(sheet, close);
  document.body.appendChild(sheet);
  activeTrap = createFocusTrap(sheet, close);
  activeTrap.activate();
  return sheet;
}

export function sideSheet(contentBuilder) {
  closeOverlays();
  const sheet = document.createElement('aside');
  sheet.className = 'side-sheet';
  const close = () => sheet.remove();
  contentBuilder(sheet, close);
  document.body.appendChild(sheet);
  activeTrap = createFocusTrap(sheet, close);
  activeTrap.activate();
  return sheet;
}
