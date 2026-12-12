/* 由 scripts/generate-modules.js 生成，请勿手工编辑。 */
export const MODULE_LOADERS = Object.freeze({
  'home': () => import('../modules/home/manifest.js'),
  'download': () => import('../modules/download/manifest.js'),
  'manage': () => import('../modules/manage/manifest.js'),
  'community': () => import('../modules/community/manifest.js'),
  'settings': () => import('../modules/settings/manifest.js')
});
