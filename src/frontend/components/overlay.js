export function closeOverlays() {
  document.querySelectorAll('.popover,.modal-backdrop,.bottom-sheet').forEach(node => node.remove());
}

export function popover(anchor, contentBuilder) {
  closeOverlays();
  const box = document.createElement('div');
  box.className = 'popover';
  contentBuilder(box);
  document.body.appendChild(box);
  const rect = anchor.getBoundingClientRect();
  const left = Math.min(window.innerWidth - 250, Math.max(14, rect.left));
  const top = Math.min(window.innerHeight - 220, Math.max(14, rect.bottom + 10));
  box.style.left = `${left}px`;
  box.style.top = `${top}px`;
  setTimeout(() => document.addEventListener('pointerdown', outside, { once: true }), 0);
  function outside(event) {
    if (!box.contains(event.target) && !anchor.contains(event.target)) box.remove();
  }
  return box;
}

export function modal(contentBuilder) {
  closeOverlays();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  const box = document.createElement('section');
  box.className = 'modal';
  box.tabIndex = -1;
  contentBuilder(box, () => backdrop.remove());
  backdrop.appendChild(box);
  document.body.appendChild(backdrop);
  box.focus();
  backdrop.addEventListener('click', event => { if (event.target === backdrop) backdrop.remove(); });
  const onKey = event => { if (event.key === 'Escape') { backdrop.remove(); document.removeEventListener('keydown', onKey); } };
  document.addEventListener('keydown', onKey);
}

export function bottomSheet(contentBuilder) {
  closeOverlays();
  const sheet = document.createElement('section');
  sheet.className = 'bottom-sheet';
  contentBuilder(sheet, () => sheet.remove());
  document.body.appendChild(sheet);
  return sheet;
}
