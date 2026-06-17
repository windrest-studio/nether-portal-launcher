const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

export function focusableElements(container) {
  return [...container.querySelectorAll(focusableSelector)].filter(element => {
    const style = getComputedStyle(element);
    return !element.hidden && element.getAttribute('aria-hidden') !== 'true' && style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export function createFocusTrap(container, close) {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const onKey = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusableElements(container);
    if (items.length === 0) {
      event.preventDefault();
      container.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  return {
    activate() {
      container.tabIndex = -1;
      document.addEventListener('keydown', onKey, true);
      (focusableElements(container)[0] || container).focus();
    },
    deactivate() {
      document.removeEventListener('keydown', onKey, true);
      if (previous && document.contains(previous)) previous.focus();
    }
  };
}

export function installRovingFocus(container, selector) {
  const items = [...container.querySelectorAll(selector)];
  if (!items.length) return () => {};
  let index = Math.max(0, items.findIndex(item => item.classList.contains('active')));
  const update = () => items.forEach((item, itemIndex) => { item.tabIndex = itemIndex === index ? 0 : -1; });
  const onKey = event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = items.length - 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') index = (index - 1 + items.length) % items.length;
    else index = (index + 1) % items.length;
    update();
    items[index].focus();
  };
  for (const item of items) item.addEventListener('keydown', onKey);
  update();
  return () => items.forEach(item => item.removeEventListener('keydown', onKey));
}
