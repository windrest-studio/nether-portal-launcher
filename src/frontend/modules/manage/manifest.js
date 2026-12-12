export default {
  id: 'manage',
  title: '管理',
  nav: { label: '管理', icon: 'manage', order: 30 },
  route: { path: '/manage' },
  layout: { mode: 'workspace' },
  load: () => import('./page.js')
};
