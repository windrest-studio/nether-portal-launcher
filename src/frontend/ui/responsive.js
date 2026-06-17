export function readViewportProfile() {
  const width = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);
  const height = Math.max(document.documentElement.clientHeight, window.innerHeight || 0);
  const coarsePointer = matchMedia('(pointer: coarse)').matches;
  return {
    width,
    height,
    className: width < 720 ? 'phone' : width < 1180 ? 'tablet' : 'desktop',
    orientation: width >= height ? 'landscape' : 'portrait',
    coarsePointer
  };
}

export function installResponsiveProfile(root, onChange = () => {}) {
  const apply = () => {
    const profile = readViewportProfile();
    root.dataset.viewport = profile.className;
    root.dataset.orientation = profile.orientation;
    root.dataset.pointer = profile.coarsePointer ? 'coarse' : 'fine';
    root.style.setProperty('--viewport-width', `${profile.width}px`);
    root.style.setProperty('--viewport-height', `${profile.height}px`);
    onChange(profile);
  };
  apply();
  window.addEventListener('resize', apply);
  window.addEventListener('orientationchange', apply);
  return () => {
    window.removeEventListener('resize', apply);
    window.removeEventListener('orientationchange', apply);
  };
}
