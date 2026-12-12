export default {
  id: 'settings',
  title: '设置',
  nav: { label: '设置', icon: 'settings', order: 50 },
  route: { path: '/settings' },
  layout: { mode: 'split' },
  load: () => import('./page.js')
};
