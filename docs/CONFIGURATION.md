# 配置参考

默认配置存放在 `config/npl.default.json`，本地改动写入 `config/npl.local.json`（已在 `.gitignore` 中忽略）。加载时会先读取默认配置，再与本地覆盖合并；数组字段按覆盖值整体替换。

## 配置加载流程

```mermaid
flowchart LR
  Default["config/npl.default.json"] --> Merge["对象深度合并"]
  Local["config/npl.local.json<br/>（可选）"] --> Merge
  Env["环境变量<br/>NPL_VAULT_PASSPHRASE<br/>CURSEFORGE_API_KEY"] --> Runtime["运行时配置"]
  Merge --> Runtime
  Runtime --> API["GET /api/settings<br/>redactConfig 脱敏"]
```

## 主要配置项

### 应用与界面

| 键名 | 默认值 | 说明 |
| --- | --- | --- |
| `app.name` | `Nether Portal Launcher` | 标题栏与接口返回的应用名称 |
| `app.version` | `0.12.3` | 当前版本号 |
| `app.host` | `127.0.0.1` | 本地服务监听地址，默认只监听本机 |
| `app.port` | `34317` | 本地服务端口 |
| `app.updateManifestUrl` | 空串 | 更新清单地址，留空时跳过远程检查 |
| `ui.language` | `zh-CN` | 默认界面语言 |
| `ui.accentColor` | `#48BDFB` | 默认强调色 |
| `ui.logoPath` | `/assets/logo.svg` | 标题栏与页面图标使用的品牌图形路径 |
| `ui.backgroundBlurPercent` | `50` | 非首页壁纸的默认模糊程度 |

### Minecraft 与下载

| 键名 | 默认值 | 说明 |
| --- | --- | --- |
| `minecraft.gameDirectory` | `.runtime/minecraft` | 游戏文件根目录 |
| `minecraft.metadataDirectory` | `.runtime/metadata` | 版本元数据缓存目录 |
| `minecraft.versionManifestUrl` | Mojang `version_manifest_v2.json` | 官方版本清单地址 |
| `minecraft.resourcesBaseUrl` | `https://resources.download.minecraft.net` | 资源文件下载根地址 |
| `minecraft.defaultMemoryMinMb` | `1024` | 默认最小堆内存 |
| `minecraft.defaultMemoryMaxMb` | `4096` | 默认最大堆内存 |
| `minecraft.defaultWindowWidth` | `1280` | 默认游戏窗口宽度 |
| `minecraft.defaultWindowHeight` | `720` | 默认游戏窗口高度 |
| `network.downloadConcurrency` | `4` | 同时进行的下载数量，可在设置中调整到 1–16 |
| `network.requestTimeoutMs` | `45000` | 单次网络请求超时 |
| `network.retryCount` | `3` | 可重试请求的次数 |

### 账户与内容源

| 键名 | 默认值 | 说明 |
| --- | --- | --- |
| `accounts.microsoftClientId` | 空串 | Microsoft 设备码登录客户端编号；留空时使用 Minecraft 官方启动器的公开 Live Connect 客户端编号，填入 Azure 应用 GUID 时改走 Entra v2 设备码流程 |
| `accounts.microsoftTenant` | `consumers` | Entra v2 登录租户；Live Connect 流程不使用 |
| `accounts.microsoftScope` | `XboxLive.signin offline_access` | Entra v2 登录作用域；Live Connect 流程固定使用 `service::user.auth.xboxlive.com::MBI_SSL` |
| `accounts.vaultPassphraseEnv` | `NPL_VAULT_PASSPHRASE` | 保管库口令对应的环境变量名 |
| `content.modrinthApiBaseUrl` | `https://api.modrinth.com/v2` | Modrinth API 根地址 |
| `content.curseForgeApiBaseUrl` | `https://api.curseforge.com/v1` | CurseForge API 根地址 |
| `content.curseForgeApiKeyEnv` | `CURSEFORGE_API_KEY` | CurseForge 密钥环境变量名 |
| `content.preferredSources` | `["modrinth", "curseforge"]` | 资源搜索优先来源顺序 |

### 安全策略

`security.allowedHosts` 默认只允许 `127.0.0.1` 与 `localhost`。`security.contentSecurityPolicy` 规定脚本只能来自 `'self'`，样式允许内联，图片额外允许 `data:`、`blob:`、`https:`、`http:`，连接来源按官方元数据、资源站、登录域与内容站逐项列出。追加新服务域名时需要同步更新该字段。

## 本地覆盖格式

`config/npl.local.json` 只需写要修改的字段，不需要复制完整默认文件：

```json
{
  "app": {
    "port": 34318
  },
  "network": {
    "downloadConcurrency": 8
  },
  "ui": {
    "language": "zh-CN",
    "backgroundBlurPercent": 36
  }
}
```

> 修改端口或监听地址后需要重启本地服务；界面中的设置项由设置页写入 `.runtime/settings.json`，不需要手动编辑此文件。

## 环境变量

| 变量 | 用途 |
| --- | --- |
| `CURSEFORGE_API_KEY` | CurseForge 搜索与详情接口的密钥；未设置时只保留官方版本与 Modrinth 功能 |
| `NPL_VAULT_PASSPHRASE` | 账户保管库的加密口令；不设置时由保管库服务按本机策略处理 |
| `NODE_ENV` | 传入运行时用于日志与环境判断 |

## 配置脱敏

`GET /api/settings` 返回配置时会经过 `redactConfig()`：客户端编号、认证相关字段与令牌不会原样返回，界面只拿到安全展示所需的配置子集。设置页保存时按分组提交，后端通过 `SettingsStore.update(group, values)` 白名单合并并写回用户设置。