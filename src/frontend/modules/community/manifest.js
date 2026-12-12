export default {
  id: 'community',
  title: '社区',
  nav: { label: '社区', icon: 'community', order: 40 },
  route: { path: '/community' },
  layout: { mode: 'feed' },
  load: () => import('./page.js')
};
