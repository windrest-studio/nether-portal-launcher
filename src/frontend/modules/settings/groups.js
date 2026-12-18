export const SETTINGS_GROUPS = Object.freeze([
  Object.freeze({ key: 'system', label: '系统', icon: 'window', title: '系统', desc: '启动行为、窗口尺寸与开发者选项。' }),
  Object.freeze({ key: 'personal', label: '个性化', icon: 'spark', title: '个性化', desc: '主题、强调色与界面动态效果。' }),
  Object.freeze({ key: 'apps', label: '应用', icon: 'mod', title: '应用', desc: '内容来源与资源安装策略。' }),
  Object.freeze({ key: 'accounts', label: '账户', icon: 'account', title: '账户', desc: '登录凭据刷新与皮肤显示。' }),
  Object.freeze({ key: 'gaming', label: '游戏', icon: 'play', title: '游戏', desc: 'Java 运行时与内存分配。' }),
  Object.freeze({ key: 'network', label: '网络和 Internet', icon: 'network', title: '网络和 Internet', desc: '下载源、代理与联机参数。' }),
  Object.freeze({ key: 'update', label: '更新和安全', icon: 'shield', title: '更新和安全', desc: '更新通道、备份与日志记录。' })
]);
