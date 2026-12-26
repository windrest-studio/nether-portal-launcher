# 运行与维护

## 本地运行

需要 Node.js 22 或更高版本，项目没有第三方运行时依赖，可直接启动：

```bash
npm start
```

默认监听 `127.0.0.1:34317`，在浏览器访问 <http://127.0.0.1:34317>。修改端口、监听地址或下载并发数时，可在 `config/npl.local.json` 中覆盖默认配置，详见 [配置参考](CONFIGURATION.md)。

## 健康检查

```bash
curl -s http://127.0.0.1:34317/api/health
```

```json
{
  "ok": true,
  "name": "Nether Portal Launcher",
  "version": "0.12.3",
  "time": "2026-12-15T13:20:00.000Z"
}
```

## 常用命令

| 命令 | 用途 |
| --- | --- |
| `npm start` | 启动本地服务 |
| `npm test` | 运行 Node 原生测试套件 |
| `npm run check` | 执行 JS 语法与文案禁词校验 |
| `npm run check:architecture` | 检查模块、图标、排除清单与引擎契约 |
| `npm run worker:build` | 生成 Cloudflare 预览页面、Worker 内联资源与 Pages 发布目录 |
| `npm run production-test` | 启动服务并检查健康接口与页面壳 |
| `npm run package` | 生成发布压缩包 |
| `node scripts/generate-modules.js` | 重新扫描前端模块并生成清单 |
| `node scripts/check-architecture.js` | 检查模块、图标、排除清单与引擎契约 |
| `node scripts/publish.js` | 按 `.publish-exclude` 组装公开源码树 |

## 运行数据

运行数据默认位于 `.runtime/`，已被 `.gitignore` 排除，不要提交到仓库：

| 路径 | 内容 |
| --- | --- |
| `.runtime/settings.json` | 用户设置快照 |
| `.runtime/accounts.vault.json` | 加密保管库中的账户与令牌 |
| `.runtime/instances.json` | 实例列表与选中实例 |
| `.runtime/content-index.json` | 已安装模组、整合包、光影等索引 |
| `.runtime/downloads.json` | 下载队列与任务状态 |
| `.runtime/servers.json` | 收藏服务器与直连设置 |
| `.runtime/backups.json` | 备份清单与校验信息 |
| `.runtime/state.json` | 启动器状态快照 |
| `.runtime/minecraft/` | 游戏版本、依赖库、资源与实例目录 |
| `.runtime/metadata/` | Mojang 版本元数据缓存 |

## 发布与公开树

公开发布前执行 `node scripts/publish.js`。脚本读取 `.publish-exclude`，默认排除 `src/frontend/modules/community`、`src/backend/community` 与 `engine`，复制其余文件到 `.dist/public`，重新生成模块清单并校验被排除模块没有引用残留。`engine` 是独立闭源的下界引擎仓库，不随启动器公开源码分发。

## 在线预览与自动部署

Cloudflare Worker 与 Pages 地址、构建脚本、GitHub Actions 工作流和所需 Secrets 见 [部署与在线预览](DEPLOYMENT.md)。推送涉及 `cloudflare/`、`src/backend/accounts/` 或 `src/shared/` 的提交后会自动部署；手动触发 `Deploy Cloudflare` 工作流也可以重新发布。

## 日志与排查

- 开发排查可在设置页“系统 → 开发者选项”中打开调试日志、性能采样与启动命令显示。
- 启动问题先看首页的启动详情窗口对应步骤，再检查 `.runtime/` 下对应存储文件是否损坏。
- 端口被占用时修改 `config/npl.local.json` 的 `app.port`，同时确认本机防火墙未拦截回环地址。