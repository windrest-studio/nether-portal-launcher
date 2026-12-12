export default {
  id: 'home',
  title: '首页',
  nav: { label: '首页', icon: 'home', order: 10 },
  route: { path: '/home' },
  layout: { mode: 'stage' },
  load: () => import('./page.js')
};
