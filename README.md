<div align="center">

<img src="src/frontend/assets/logo.svg" alt="Nether Portal Launcher Logo" width="112" />

# 下界启动器 · Nether Portal Launcher

面向 Minecraft: Java Edition 的网页启动器，前后端同仓库维护。

[![License](https://img.shields.io/badge/license-MIT-3DA639?style=flat-square&logo=opensourceinitiative&logoColor=white)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522-339933?style=flat-square&logo=nodedotjs&logoColor=white)](package.json)
[![Version](https://img.shields.io/badge/version-0.12.3-48BDFB?style=flat-square)](package.json)
[![Runtime](https://img.shields.io/badge/runtime-zero%20dependencies-6C5CE7?style=flat-square)](#技术架构)
[![Platform](https://img.shields.io/badge/platform-Web-0EA5E9?style=flat-square&logo=googlechrome&logoColor=white)](#环境要求)
[![Minecraft](https://img.shields.io/badge/Minecraft-Java%20Edition-62B47A?style=flat-square)](https://www.minecraft.net/)
[![CI](https://github.com/windrest-studio/nether-portal-launcher/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/windrest-studio/nether-portal-launcher/actions/workflows/ci.yml)
[![Deploy Cloudflare](https://github.com/windrest-studio/nether-portal-launcher/actions/workflows/deploy-cloudflare.yml/badge.svg?branch=main)](https://github.com/windrest-studio/nether-portal-launcher/actions/workflows/deploy-cloudflare.yml)
[![Cloudflare Workers](https://img.shields.io/badge/Workers-npl--preview.cragrest.workers.dev-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://npl-preview.cragrest.workers.dev)
[![Cloudflare Pages](https://img.shields.io/badge/Pages-nether--portal--launcher.pages.dev-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://nether-portal-launcher.pages.dev)

</div>

<details open>
<summary><b>目录</b></summary>

- [项目简介](#项目简介)
- [界面预览](#界面预览)
- [在线预览](#在线预览)
- [功能](#功能)
- [技术架构](#技术架构)
- [环境要求](#环境要求)
- [快速开始](#快速开始)
- [常用命令](#常用命令)
- [配置](#配置)
- [目录结构](#目录结构)
- [文档导航](#文档导航)
- [参与开发](#参与开发)
- [交流群](#交流群)
- [许可证与第三方组件](#许可证与第三方组件)

</details>

## 项目简介

下界启动器（Nether Portal Launcher，简称 NPL）是面向 Minecraft: Java Edition 的网页启动器。前端使用原生 ES Module 构建单页界面，后端运行在本地 Node.js 服务上，负责账户认证、版本元数据、内容下载校验、实例管理与本地 Java 进程启动。

界面不需要打包器，也没有第三方运行时依赖；下载队列、启动计划与设置状态都由本地服务维护，浏览器端只负责交互与任务展示。

> [!IMPORTANT]
> 下界引擎（Nether Engine）是独立的闭源项目，位于引擎自己的仓库，不随本仓库分发。启动器通过 `src/frontend/core/engine-loader.js` 预留引擎接入边界，当前默认以本地 Java 进程方式启动游戏。

## 界面预览

[![下界启动器首页：3D 皮肤、时间组件与启动按钮](docs/screenshots/home-desktop.png)](docs/screenshots/home-desktop.png)

<p align="center"><sub>首页 · 3D 皮肤展示、时间组件与快速启动</sub></p>

| 下载 | 管理 |
| --- | --- |
| [![下载页：模组资源列表](docs/screenshots/download-mods.png)](docs/screenshots/download-mods.png) | [![管理页：实例概览](docs/screenshots/manage-instance.png)](docs/screenshots/manage-instance.png) |
| 模组、整合包、光影与游戏版本 | 实例、模组健康度与游戏目录 |

| 设置 | 首页 · 版本切换 |
| --- | --- |
| [![设置页：个性化分组](docs/screenshots/settings-personal.png)](docs/screenshots/settings-personal.png) | [![首页：切换游戏版本面板](docs/screenshots/version-panel.png)](docs/screenshots/version-panel.png) |
| 宽屏三栏分组与即时保存 | 长按或右键启动按钮切换版本 |

## 在线预览

- Cloudflare Worker：<https://npl-preview.cragrest.workers.dev>
- Cloudflare Pages：<https://nether-portal-launcher.pages.dev>

在线预览由 Cloudflare Worker 的账户接口提供微软设备码登录、Yggdrasil 外置登录与离线账号，账户列表按浏览器会话隔离保存在 Durable Object 中。预览环境不保存刷新令牌和账号密码，令牌过期后需要重新登录；下载、实例与启动等操作仍使用界面内置数据。部署方式与 GitHub Actions 配置见 [部署说明](docs/DEPLOYMENT.md)。

## 功能

| 模块 | 能做什么 | 说明 |
| --- | --- | --- |
| **主页** | 账户信息、3D 皮肤展示、版本切换、壁纸时钟与启动按钮 | 皮肤由 Minevo3D 渲染，支持拖拽旋转与滚轮缩放；每次启动会打开可拖动的任务详情窗口 |
| **下载** | 搜索、筛选与下载 Minecraft 版本、模组、整合包、光影和控制布局 | 支持下载队列、进度统计、已安装内容查看与移除；版本文件按 SHA-1 校验 |
| **管理** | 以实例为中心管理模组、材质包、光影、世界、服务器与整合包 | 支持名单备份、模组冲突检查、实例隔离与目录维护 |
| **社区** | 推荐、热门、关注与话题内容流 | 支持排序筛选、瀑布流卡片、评论、点赞与发布；公开源码树可通过发布过滤排除该模块 |
| **设置** | 系统、个性化、应用、账户、游戏、网络和 Internet、更新和安全 | 宽屏横屏三栏布局，窄横屏切换顶部横向分组条，手机竖屏长按顶栏设置图标弹出分类面板 |

## 技术架构

```mermaid
flowchart LR
  subgraph Browser["浏览器端 · 原生 ES Module"]
    Shell["页面外壳 / 标题栏 / 导航胶囊"]
    Modules["modules/<br/>home · download · manage · community · settings"]
    Core["core/<br/>registry · router · navigation · layout · engine-loader"]
    UI["components / ui<br/>任务窗口 · 浮层 · 皮肤渲染"]
    Shell --> Core
    Core --> Modules
    Modules --> UI
  end

  subgraph Server["本地 Node.js 服务"]
    HTTP["http/<br/>路由 · Host 校验 · 静态文件"]
    Services["accounts · minecraft · content<br/>downloads · instances · backup · settings<br/>servers · diagnostics · updates · community"]
    HTTP --> Services
  end

  Modules -->|"fetch /api/*"| HTTP
  Services --> Runtime[(".runtime/<br/>配置快照 · 账户保管库 · 游戏目录")]
```

- **前端**：按页面模块组织，每个模块自带 `manifest.js` 与 `page.js`，由脚本生成导航和路由清单；删除模块目录即可裁剪页面。
- **后端**：按业务域拆分，账户令牌保存在加密保管库中，下载与启动任务由队列和计划器维护，接口只监听本机 `127.0.0.1`。
- **图形**：首页 3D 皮肤预览使用随发布包引入的 Minevo3D 与 three.js，不参与构建，也不经过二次打包。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| Node.js | 22 或更高版本，项目没有第三方运行时依赖 |
| 浏览器 | 支持 ES Module 的现代浏览器；首页 3D 皮肤预览需要 WebGL 2 |
| Java | 启动游戏需要本机安装可用的 Java 运行时 |
| 网络 | 可访问 Mojang 元数据、Microsoft 登录、Modrinth 等外部服务 |
| 密钥 | 使用 CurseForge 搜索时需要设置 `CURSEFORGE_API_KEY` |

## 快速开始

在项目根目录启动本地服务：

```bash
npm start
```

服务默认监听 `127.0.0.1:34317`，在浏览器打开 <http://127.0.0.1:34317> 即可进入启动器。确认服务可用：

```bash
curl http://127.0.0.1:34317/api/health
```

> [!NOTE]
> Modrinth 无需配置即可搜索。需要启用 CurseForge 时，在启动前设置 `CURSEFORGE_API_KEY` 环境变量；未设置时 CurseForge 会自动停用，不影响其他来源。运行数据、账户保管库与游戏文件默认写入 `.runtime/`。

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm start` | 启动本地服务 |
| `npm test` | 运行 Node 原生单元测试 |
| `npm run check` | 检查语法与文案 |
| `npm run check:architecture` | 检查模块、图标、排除清单与引擎契约 |
| `npm run worker:build` | 生成 Cloudflare 预览页面与 Worker 内联资源 |
| `npm run production-test` | 启动服务并检查健康接口与页面壳 |
| `npm run package` | 生成发布压缩包 |
| `node scripts/generate-modules.js` | 重新扫描前端模块并生成导航与路由清单 |
| `node scripts/check-architecture.js` | 检查模块目录、图标、发布排除与引擎边界 |
| `node scripts/publish.js` | 按 `.publish-exclude` 组装公开源码树 |

## 配置

默认配置位于 `config/npl.default.json`，本地覆盖写入 `config/npl.local.json`（不纳入版本跟踪）。常用配置项：

| 配置项 | 说明 |
| --- | --- |
| `app.host` / `app.port` | 本地服务监听地址与端口，默认 `127.0.0.1:34317` |
| `minecraft.gameDirectory` | 游戏文件目录，默认 `.runtime/minecraft` |
| `minecraft.versionManifestUrl` | Mojang 版本元数据地址 |
| `network.downloadConcurrency` | 下载并发数，默认 `4` |
| `content.modrinthApiBaseUrl` / `content.curseForgeApiKeyEnv` | 内容源地址与 CurseForge 密钥环境变量名 |
| `ui.wallpaperDirectory` / `ui.language` / `ui.accentColor` | 壁纸目录、界面语言与主题色 |

完整字段与合并规则见 [配置参考](docs/CONFIGURATION.md)。

## 目录结构

```text
src/
├─ backend/      账户、版本、下载、内容、实例、备份、服务器、诊断与 HTTP 服务
├─ frontend/     页面外壳、模块目录、图标、样式、组件与 vendor 第三方库
├─ shared/       常量、API 路由表与模块清单
└─ main.js       本地服务入口
config/          默认配置与本地覆盖
docs/            接口、架构、配置、部署、界面与使用文档
scripts/         模块生成、架构检查、打包、发布过滤与冒烟测试
cloudflare/      Worker 在线预览、账户接口与 Pages 构建脚本
.github/         CI、Cloudflare 部署工作流与仓库模板
tests/           Node 原生测试
```

## 文档导航

| 分类 | 文档 |
| --- | --- |
| **架构与开发** | [架构说明](docs/ARCHITECTURE.md) · [模块系统](docs/MODULE_SYSTEM.md) · [接口文档](docs/API.md) · [图标系统](docs/ICON_SYSTEM.md) |
| **使用与界面** | [使用指南](docs/USER_GUIDE.md) · [启动流程](docs/LAUNCH_FLOW.md) · [界面规范](docs/UI_SPECIFICATION.md) · [响应式界面](docs/RESPONSIVE_INTERFACE.md) · [设置参考](docs/SETTINGS_REFERENCE.md) |
| **运行与维护** | [配置参考](docs/CONFIGURATION.md) · [运行与维护](docs/OPERATIONS.md) · [部署与在线预览](docs/DEPLOYMENT.md) · [性能与可靠性设计](docs/OPTIMIZATION.md) · [资源提供方](docs/RESOURCE_PROVIDERS.md) |
| **安全与排错** | [安全说明](docs/SECURITY.md) · [任务进度窗口](docs/TASK_PROGRESS.md) · [故障排查](docs/TROUBLESHOOTING.md) |

完整文档索引与推荐阅读顺序见 [docs/README.md](docs/README.md)。

## 参与开发

- 提交改动前运行 `npm run check`、`npm run check:architecture` 与 `npm test`；涉及服务和页面壳的改动再运行 `npm run production-test`。
- Cloudflare 预览改动运行 `npm run worker:build`；推送涉及 `cloudflare/` 的改动后由 GitHub Actions 自动部署 Worker 与 Pages。
- 提交信息与协作约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。
- 新增或删除前端模块后运行 `node scripts/generate-modules.js`，不要手动修改 `src/shared/modules.js`。
- 公开源码树由 `node scripts/publish.js` 生成；不要提交 `.runtime/`、`.dist/`、`node_modules/` 或 `engine/`。
- 提交 Issue 或 Pull Request 时说明复现步骤、预期结果与实际结果；界面改动建议附带截图。
- 修改第三方组件或引入新依赖前确认许可证兼容，并保留原有版权与许可证文件。

## 交流群

遇到使用问题、想了解开发进度或参与讨论，可以加入 **NPL技术交流**（QQ 群号：`1134271435`）。问题反馈优先通过 GitHub Issues 提交，方便记录和跟进。

<div align="center">
  <a href="docs/assets/qq-group.jpg"><img src="docs/assets/qq-group.jpg" alt="NPL技术交流 QQ 群二维码" width="240" /></a>
  <p><sub>扫码加入 NPL技术交流</sub></p>
</div>

## 许可证与第三方组件

本项目采用 [MIT License](LICENSE) 开源。

| 项目 | 说明 |
| --- | --- |
| 版权 | Copyright (c) 2026 Windrest Studio |
| 允许 | 使用、复制、修改、合并、发布、分发、再许可与销售 |
| 条件 | 复制或分发时保留版权声明与许可证全文 |
| 品牌标识 | “Nether Portal Launcher”“下界启动器”“NPL”及 Logo 不随代码许可证授权，请勿以官方名义发布或暗示与官方存在关联 |

| 第三方组件 | 用途 | 许可证 | 位置 |
| --- | --- | --- | --- |
| [Minevo3D](https://github.com/DryanFTH/Minevo3D) | 首页 3D 皮肤渲染 | MIT | `src/frontend/vendor/minevo3d/` |
| [three.js](https://github.com/mrdoob/three.js) | WebGL 3D 渲染基础库 | MIT | `src/frontend/vendor/three/` |

> [!NOTE]
> 本项目与 Mojang Studios、Microsoft 无关联，Minecraft 是 Mojang Studios 的商标。下载与运行游戏时请遵守 Minecraft 最终用户许可协议及所在地区的相关法律。

<div align="center">
<sub>Windrest Studio · Nether Portal Launcher</sub>
</div>