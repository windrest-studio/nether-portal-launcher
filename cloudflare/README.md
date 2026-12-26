# Cloudflare 在线预览

本目录提供下界启动器的云端界面预览与账户登录接口，部署在 `npl-preview` Worker 与 `nether-portal-launcher` Pages 项目上。

## 在线地址

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| Worker | <https://npl-preview.cragrest.workers.dev> | 自带静态页面与同源 `/api/accounts/*` 接口 |
| Pages | <https://nether-portal-launcher.pages.dev> | 静态页面，账户接口跨源请求 Worker |

在线预览支持离线账号、微软设备码登录与 Yggdrasil 外置登录。微软和 Yggdrasil 登录完成后只保留公开账户信息，不保存 `accessToken`、`refreshToken` 等凭据，因此“刷新令牌”操作在预览环境中不可用。其他下载、实例与启动类操作仍读取前端内置数据，不代表本地服务端状态。

## 结构

```text
cloudflare/
├─ public/index.html       在线预览页面（单文件，由本地构建结果整理而来）
├─ src/worker.js           Worker 入口：静态页面、账户接口、Durable Object 存取
├─ scripts/build-page.mjs  把 public/index.html 生成为 src/page.js
├─ scripts/build-pages.mjs 生成 Pages 发布目录 dist/
└─ wrangler.jsonc          Worker 名称、Durable Object 与兼容配置
```

`src/page.js`、`dist/` 与 `.wrangler/` 都是构建产物，已被 `.gitignore` 排除。

## 本地构建与部署

```bash
node cloudflare/scripts/build-page.mjs
node cloudflare/scripts/build-pages.mjs
npx wrangler@4.177.0 deploy --config cloudflare/wrangler.jsonc
npx wrangler@4.177.0 pages deploy cloudflare/dist --project-name nether-portal-launcher --branch main
```

本地部署需要设置 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID`。Token 需要具备 Workers Scripts 与 Cloudflare Pages 的编辑权限。

## 会话与跨源

- Worker 同源访问时用 `HttpOnly` Cookie 保存会话标识。
- Pages 跨源访问时由页面在 `localStorage` 生成会话标识，并通过 `x-npl-session` 请求头发送；Worker 按该标识隔离 Durable Object 中的账户列表。
- Worker 的账户接口只接受同源或页面发起的 JSON 请求，不保存账号密码与刷新令牌。

## GitHub Actions

仓库内的两个工作流负责自动化：

| 工作流 | 触发 | 内容 |
| --- | --- | --- |
| `CI` | Push 到 `main`、Pull Request、手动触发 | 语法与文案检查、架构检查、单元测试、构建预览资源、Worker 打包校验 |
| `Deploy Cloudflare` | Push 到 `main` 且改动涉及 `cloudflare/`、账户后端或共享模块，或手动触发 | 构建资源后部署 Worker 与 Pages |

部署工作流需要仓库 Secrets：`CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID`。