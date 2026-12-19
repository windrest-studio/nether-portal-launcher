# 下界启动器（Nether Portal Launcher）

下界启动器（Nether Portal Launcher，简称 NPL）是面向 Minecraft: Java Edition 的网页启动器。前端使用原生 ES Module 构建单页界面，后端运行在本地 Node.js 服务上，负责账户认证、版本元数据、内容下载校验、实例管理与本地 Java 进程启动。

> 下界引擎（Nether Engine）是独立的闭源项目，与本仓库分开维护，不随启动器源码分发。

## 功能

- **主页**：账户信息与可拖拽旋转、滚轮缩放的 3D 皮肤展示、版本切换、壁纸时钟，以及每次启动都会打开的启动任务详情窗口。
- **下载**：Minecraft 版本、模组、整合包、光影与控制布局的搜索、筛选、下载队列、进度查看和已安装内容移除。
- **管理**：以实例为中心管理模组、材质包、光影、世界、服务器与整合包，支持备份、模组冲突检查与实例目录维护。
- **社区**：推荐、热门、关注与话题内容流，支持排序筛选、瀑布流卡片、评论、点赞与发布。
- **设置**：横屏分栏布局，覆盖系统、个性化、应用、账户、游戏、网络和 Internet、更新和安全。

## 环境要求

- Node.js 22 或更高版本，运行时代码不使用第三方依赖
- 可访问 Mojang 元数据、Microsoft 登录、Modrinth 等外部服务
- 启动游戏需要本机安装 Java 运行时

## 快速开始

在项目根目录启动本地服务：

```bash
npm start
```

服务默认监听 `127.0.0.1:34317`，在浏览器打开 <http://127.0.0.1:34317> 即可进入启动器。使用 CurseForge 搜索时，需要通过环境变量 `CURSEFORGE_API_KEY` 提供密钥。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `npm start` | 启动本地服务 |
| `npm test` | 运行 Node 原生单元测试 |
| `npm run check` | 检查语法与文案 |
| `npm run production-test` | 启动服务并检查健康接口与页面壳 |
| `npm run package` | 生成发布压缩包 |
| `node scripts/generate-modules.js` | 重新扫描前端模块并生成导航与路由清单 |
| `node scripts/check-architecture.js` | 检查模块目录、图标、发布排除与引擎边界 |
| `node scripts/publish.js` | 按 `.publish-exclude` 组装公开源码树 |

## 配置

默认配置位于 `config/npl.default.json`，本地覆盖写入 `config/npl.local.json`（不纳入版本跟踪）。常用配置项：

- `app.host` / `app.port`：本地服务监听地址与端口。
- `minecraft.gameDirectory`：游戏文件目录，默认 `.runtime/minecraft`。
- `minecraft.versionManifestUrl`：Mojang 版本元数据地址。
- `network.downloadConcurrency`：下载并发数，默认 4。
- `content.modrinthApiBaseUrl`、`content.curseForgeApiKeyEnv`：内容源地址与 CurseForge 密钥环境变量名。
- `ui.wallpaperDirectory`、`ui.language`、`ui.accentColor`：壁纸目录、界面语言与主题色。

完整配置说明见 [docs/CONFIGURATION.md](docs/CONFIGURATION.md)。

## 目录结构

```text
src/
├─ backend/      账户、版本、下载、内容、实例、备份、服务器、诊断与 HTTP 服务
├─ frontend/     页面外壳、模块目录（home/download/manage/community/settings）、图标、样式与 vendor 第三方库
├─ shared/       常量、API 路由表与模块清单
└─ main.js       本地服务入口
config/          默认配置与本地覆盖
docs/            接口、架构、配置、图标、界面与使用文档
scripts/         模块生成、架构检查、打包、发布过滤与冒烟测试
tests/           Node 原生测试
```

## 许可证

本项目采用 [MIT License](LICENSE) 开源。

- 可以自由使用、复制、修改、合并、发布、分发、再许可和销售本项目。
- 复制或分发时须保留版权声明和许可证全文。
- 软件按“现状”提供，不附带任何明示或默示的担保。

项目名称、Logo 等品牌标识不随代码许可证授权，请勿以官方名义发布或暗示与官方存在关联。第三方组件继续遵循各自的许可证。

## 第三方组件

首页的 3D 皮肤预览使用 [Minevo3D](https://github.com/DryanFTH/Minevo3D) 与 [three.js](https://github.com/mrdoob/three.js)。两者都以发布包形式放在 `src/frontend/vendor/`，不经过二次打包，MIT 许可证随源码保留。

## 账户与内容源

启动器支持离线账户、Microsoft 设备代码登录以及兼容 Yggdrasil 的外部认证服务器。令牌由本地保管库加密保存，不写入普通状态文件。Modrinth 无需密钥即可搜索；CurseForge 需要配置 `CURSEFORGE_API_KEY`。游戏文件来自 Mojang 元数据，并在元数据提供 SHA-1 时进行校验。

## 文档

- [架构说明](docs/ARCHITECTURE.md)
- [模块系统](docs/MODULE_SYSTEM.md)
- [配置参考](docs/CONFIGURATION.md)
- [接口文档](docs/API.md)
- [启动流程](docs/LAUNCH_FLOW.md)
- [图标系统](docs/ICON_SYSTEM.md)
- [任务进度窗口](docs/TASK_PROGRESS.md)
- [资源提供方](docs/RESOURCE_PROVIDERS.md)
- [界面规范](docs/UI_SPECIFICATION.md)
- [响应式界面](docs/RESPONSIVE_INTERFACE.md)
- [设置参考](docs/SETTINGS_REFERENCE.md)
- [安全说明](docs/SECURITY.md)
- [运行与维护](docs/OPERATIONS.md)
- [性能与可靠性设计](docs/OPTIMIZATION.md)
- [使用指南](docs/USER_GUIDE.md)
- [故障排查](docs/TROUBLESHOOTING.md)