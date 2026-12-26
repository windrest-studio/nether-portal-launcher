# 设置参考

设置页在宽屏横屏使用左侧分组、中央详情、右侧说明的三栏布局；窄横屏与短横屏将分组移到顶部横向滚动，手机竖屏则隐藏分组条并通过长按顶栏设置图标弹出分类面板。所有修改通过 `POST /api/settings` 按分组保存到 `.runtime/settings.json`，无需重启启动器；界面语言等少数选项在重启后完整生效。

## 分组与默认值

### 系统

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `launch.versionIsolation` | `true` | 为每个游戏版本使用独立目录 |
| `launch.instanceIsolation` | `true` | 实例之间不共享存档与配置 |
| `launch.offlineMode` | `false` | 断网时仍进入已安装版本 |
| `launch.keepLauncherVisible` | `true` | 启动后保留启动器窗口 |
| `window.behaviorAfterLaunch` | `keep` | 启动后行为：`keep`、`hide`、`close` |
| `window.width` / `window.height` | `1280` / `720` | 游戏窗口尺寸，范围分别为 320–16384 与 240–16384 |
| `window.fullscreen` | `false` | 全屏启动 |
| `window.unlockFps` / `disableVsync` | `false` | 帧率解锁与关闭垂直同步 |
| `window.gpuPreference` | `system` | 图形处理器：`system`、`high`、`low` |
| `debug.enabled` / `performanceLogs` | `false` | 调试日志与性能采样 |
| `debug.showLaunchCommand` | `false` | 日志中打印最终 Java 命令行 |
| `debug.logLevel` | `info` | 日志级别：`error`、`warn`、`info`、`debug` |
| `debug.crashAnalysis` | `true` | 异常退出后收集崩溃诊断 |

### 个性化

| 字段 | 可选值 | 默认值 |
| --- | --- | --- |
| `appearance.theme` | `light`、`dark`、`system` | `light` |
| `appearance.accentColor` | 颜色值 | `#48BDFB` |
| `appearance.language` | `zh-CN`、`en-US` | `zh-CN` |
| `appearance.style` | `current`、`legacy` | `current` |
| `appearance.layout` | `compact`、`standard`、`wide` | `standard` |
| `appearance.backgroundKind` | `solid`、`gradient`、`image` | `gradient` |
| `appearance.backgroundImage` | 图片地址或数据地址 | 空串 |
| `appearance.motionLevel` | `full`、`standard`、`reduced` | `standard` |

### 应用

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `content.defaultSource` | `modrinth` | 默认资源来源：`modrinth`、`curseforge`、`auto` |
| `content.autoFabric` / `autoForge` / `autoOptifine` | `false` | 安装整合包时自动匹配对应加载器 |
| `content.conflictStrategy` | `warn` | 模组重名策略：`warn`、`replace`、`skip` |
| `content.modpackExportFormat` | `mrpack` | 整合包导出格式：`mrpack`、`zip` |
| `content.updateCheck` | `true` | 启动时检查已安装资源更新 |

### 账户

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `account.tokenRefreshLeadMinutes` | `30` | 令牌到期前提前刷新的分钟数，范围 5–240 |
| `account.validationHistoryLimit` | `20` | 本地保留的验证记录条数，范围 1–200 |
| `account.skinModel` | `steve` | 皮肤模型：`steve`（经典 4 像素手臂）或 `alex`（纤细 3 像素手臂） |
| `account.showSkinInTitle` | `true` | 在标题栏显示当前账号皮肤头像 |

账户面板由顶栏账户胶囊点击或长按打开。面板上方列出已有账户并支持点击切换与删除，底部固定提供三种添加方式，分别调用后端真实接口：

| 入口 | 请求接口 | 说明 |
| --- | --- | --- |
| 微软账号 | `POST /api/accounts/microsoft/device`、`POST /api/accounts/microsoft/poll` | 展示设备代码与验证地址，按返回间隔轮询，成功后写入账户、同步皮肤并自动选中；默认使用内置的公开 Live Connect 客户端编号，配置 `accounts.microsoftClientId` 为 Azure GUID 时走 Entra v2 流程 |
| 离线账号 | `POST /api/accounts`（`action: "offline"`） | 填写玩家名称、可选皮肤地址与 Steve/Alex 模型，皮肤 PNG 下载后保存为本地 data URL，新增后自动切换到新账户 |
| 外置登录 | `POST /api/accounts/yggdrasil/meta`、`POST /api/accounts/yggdrasil` | 填写 API 根地址、可选服务器名称、用户名与密码；可点“识别”读取 metadata 自动填名，登录成功后令牌存入本地保管库、同步角色皮肤并自动选中 |

### 游戏

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `runtime.globalJavaPath` | 空串 | 留空时自动探测可用 Java |
| `runtime.runtimePolicy` | `auto` | 运行时策略：`auto`、`system`、`custom` |
| `runtime.jvmArguments` | 空串 | 附加 JVM 参数，每行一个或用空格分隔 |
| `runtime.minMemoryMb` | `1024` | 最小堆内存，范围 256–131072 |
| `runtime.maxMemoryMb` | `4096` | 最大堆内存，不得小于最小内存，范围 512–131072 |
| `launch.gameArguments` | 空串 | 原样传给游戏主类的附加参数 |

### 网络和 Internet

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `network.mirror` | `official` | 下载源：`official`、`mirror` |
| `network.concurrency` | `4` | 并发下载数，范围 1–16 |
| `network.verifySha1` | `true` | 下载完成后校验 SHA-1 |
| `network.offlineCache` | `true` | 复用已下载资源 |
| `network.p2pEnabled` | `false` | P2P 加速开关 |
| `network.p2pSpeedLimitKbps` | `0` | P2P 限速，0 表示不限速 |
| `network.proxyMode` | `system` | 代理模式：`system`、`direct`、`custom` |
| `network.proxyUrl` | 空串 | 自定义代理地址，支持 `http` 与 `socks5` |
| `servers.directConnect` / `syncFavorites` | `true` / `false` | 直接连接与收藏服务器同步 |
| `servers.builtInServer` | `false` | 启动游戏时同时拉起本地服务端 |
| `servers.builtInServerMemoryMb` | `2048` | 内置服务端内存，范围 512–32768 |
| `servers.authServerUrl` | 空串 | 外置 Yggdrasil 认证服务器根地址 |

### 更新和安全

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `updates.channel` | `stable` | 更新通道：`stable`、`beta` |
| `updates.checkFrequency` | `daily` | 检查频率：`always`、`daily`、`weekly`、`never` |
| `updates.autoCheck` | `true` | 自动检查启动器更新 |
| `updates.quickLaunchShortcut` | 空串 | 命令行快速启动附加参数 |
| `backup.cycle` | `off` | 自动备份周期 |
| `backup.retentionCount` | `10` | 备份保留数量，范围 1–100 |
| `backup.include` | `worlds`、`options`、`config`、`mods`、`screenshots`、`resourcepacks`、`shaderpacks` | 参与备份的目录 |
| `backup.cleanup` | `true` | 超出保留数量时清理旧备份 |

## 保存行为

界面修改采用防抖保存：停止操作约 320 毫秒后提交当前分组，状态栏显示“正在保存…”“已保存”或“保存失败”。保存失败时保留当前草稿并弹出错误提示，不会悄悄丢弃修改。

```bash
curl -s -X POST http://127.0.0.1:34317/api/settings \
  -H 'content-type: application/json' \
  -d '{"group":"appearance","values":{"theme":"light","motionLevel":"reduced"}}'
```

> 设置分组校验失败时会返回错误说明；`normalizeGroup()` 会对枚举、数值范围与对象字段做兜底，避免非法值写入 `.runtime/settings.json`。