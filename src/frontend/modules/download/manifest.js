export default {
  id: 'download',
  title: '下载',
  nav: { label: '下载', icon: 'download', order: 20 },
  route: { path: '/download' },
  layout: { mode: 'workspace' },
  load: () => import('./page.js')
};
