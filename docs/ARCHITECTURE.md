# 架构说明

下界启动器（Nether Portal Launcher）由本地 Node.js 服务与浏览器端原生 ES Module 界面组成，不使用打包器，也不依赖第三方前端框架。首页皮肤由 Minevo3D 渲染，它和 three.js 以发布包形式放在 `src/frontend/vendor/`，不参与构建。界面所有数据读写都经过 `/api/*` 接口，长耗时操作由下载队列和启动计划器维护状态，界面只负责展示任务窗口和进度提示。

> 下界引擎（Nether Engine）是独立的闭源项目，不在本仓库内；启动器通过 `engine-loader` 适配本地 Java 启动，不假设浏览器端已打入 WASM 运行时。

## 总览

```mermaid
flowchart LR
  subgraph 浏览器["浏览器界面"]
    Shell["页面外壳 / 标题栏 / 导航"]
    Modules["modules/<br/>home · download · manage · community · settings"]
    Core["core/<br/>registry · router · navigation · layout · engine-loader"]
    UI["ui/ 与 components/<br/>浮层 · 提示 · 任务窗口 · 皮肤渲染"]
    Shell --> Core
    Core --> Modules
    Modules --> UI
  end

  subgraph 本地服务["本地 Node.js 服务"]
    HTTP["http/<br/>路由 · 静态文件 · API 处理"]
    Services["accounts · minecraft · content<br/>downloads · community · settings<br/>instances · backup · servers · diagnostics · updates"]
  end

  Modules -->|"fetch /api/*"| HTTP
  HTTP --> Services
  Services --> Disk[".runtime/ 运行数据"]
```

## 目录职责

| 目录 | 职责 |
| --- | --- |
| `src/backend/accounts` | 账户存储、离线账户、Microsoft 设备码登录、Yggdrasil 认证与令牌保管库 |
| `src/backend/minecraft` | 版本元数据、规则与启动参数、Java 探测、下载计划、启动计划与本地进程启动 |
| `src/backend/content` | Modrinth、可选 CurseForge、已安装内容索引、整合包解析、资源安装与模组冲突检查 |
| `src/backend/downloads` | 下载队列、并发控制、进度与速度统计、SHA-1 校验、取消与重试 |
| `src/backend/community` | 可选装配的本地社区存储与接口 |
| `src/backend/settings` | 用户设置快照、分组更新与界面配置输出 |
| `src/backend/instances`、`backup`、`servers` | 实例隔离与选择、基于清单的备份、服务器收藏与直连参数 |
| `src/backend/diagnostics`、`updates` | Java 兼容性、磁盘、网络端点与崩溃摘要；更新清单检查 |
| `src/backend/http` | Host 校验、API 路由注册、JSON 响应与静态文件服务 |
| `src/frontend/core` | 模块注册表、生成式加载表、路由、导航状态、布局推导与引擎加载契约 |
| `src/frontend/modules` | 五个页面模块，每个模块自带 `manifest.js` 与 `page.js` |
| `src/frontend/components`、`ui` | 标题栏、遮罩、提示、任务窗口、焦点管理、瀑布流、响应式配置与 HTML 净化；`ui/skinViewer.js` 封装 Minevo3D，负责首页皮肤的装载、默认皮肤回退与销毁 |
| `src/frontend/vendor` | three.js 与 Minevo3D 的发布包及许可证，按原样入库，不参与构建 |
| `src/shared` | 项目常量、API 路由表、设置分组与生成后的模块编号 |
| `config/` | 默认配置 `npl.default.json` 与本地覆盖 `npl.local.json` |
| `scripts/` | 模块生成、架构检查、发布过滤、打包、冒烟测试与文案校验 |

## 后端分层

路由层只做参数提取和结果包装，不直接拼接文件路径。业务层分别维护自己的存储文件，统一落在 `.runtime/` 下：

```text
.runtime/
├─ state.json              启动器状态快照
├─ accounts.vault.json     加密后的账户与令牌
├─ settings.json           用户设置
├─ instances.json          实例列表与选中状态
├─ content-index.json      已安装资源索引
├─ downloads.json          下载队列快照
├─ servers.json            服务器收藏
├─ backups.json            备份清单
├─ community.json          本地社区内容
├─ minecraft/              游戏文件与版本目录
└─ metadata/               Mojang 版本元数据缓存
```

可选模块的后端服务使用动态导入：当模块目录和后端服务都被 `.publish-exclude` 排除时，启动器注册路由时会跳过对应服务，而不是在启动阶段抛错。核心服务（账户、版本、下载、内容、设置、实例等）始终存在。

## 前端外壳与模块

1. `src/frontend/app.js` 读取生成后的模块清单，创建标题栏、导航胶囊和页面容器。
2. 首次进入某个标签时按 `manifest.js` 的 `load()` 懒加载页面命名空间，之后复用已加载的命名空间。
3. 页面模块只暴露 `render(target)` 与可选的 `onEnter()`；标题栏不硬编码任何标签页 ID。
4. 状态变化通过 `subscribe` 触发重绘，首页仅在账户、选中版本或实例列表的签名变化时重建。

模块清单由脚本生成，禁止手改：

```bash
node scripts/generate-modules.js
node scripts/generate-modules.js --check
```

## 共享常量与发布过滤

- `src/shared/constants.js`：统一导出 `ROUTES`、设置分组、下载分类、加载器类型与运行文件名。
- `src/shared/modules.js`：由模块生成脚本写入的模块编号列表。
- `.publish-exclude`：公开源码树需要剔除的路径，当前默认包含社区前后端与 `engine`。
- `scripts/publish.js`：按排除清单复制公开树，重新生成模块清单并验证被排除模块没有残留引用。

## 脚本与质量检查

| 脚本 | 作用 |
| --- | --- |
| `scripts/generate-modules.js` | 扫描 `src/frontend/modules/`，生成前端加载表与共享模块编号 |
| `scripts/check-architecture.js` | 校验生成文件是否最新、模块图标是否存在、是否残留旧页面引用、发布排除是否完整、引擎契约是否一致 |
| `scripts/validate.js` | 遍历源码检查 JS 语法与文案禁词 |
| `scripts/publish-filter.js` | 纯函数形式匹配发布排除清单 |
| `scripts/package.js`、`scripts/production-smoke.js` | 打包发布产物并执行生产冒烟检查 |

## 引擎边界

`engine/` 是独立的下界引擎（Nether Engine）仓库，已在启动器 `.gitignore` 中忽略，不随启动器公开源码分发：

- `engine/crates/core`：class 解析、常量池、指令与 IR、控制流、Stackifier、WASM GC 发射器、类/方法/字段注册表与编译入口。
- `engine/crates/engine` 与 `engine/crates/wasm-bridge`：面向浏览器宿主的绑定与桥接层。

启动器前端通过 `src/frontend/core/engine-loader.js` 暴露当前运行能力：`mode` 为 `local-java`，`wasmRuntime` 为 `false`，启动计划与进程创建委托给本地后端。引擎的构建与验证命令见其自身 README。