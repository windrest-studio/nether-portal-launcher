# 部署与在线预览

## 在线入口

| 入口 | 地址 |
| --- | --- |
| Cloudflare Worker | <https://mc-npl.cragrest.workers.dev> |
| Cloudflare Pages | <https://mc-npl.pages.dev> |

两个入口共用 `cloudflare/public/index.html` 作为界面。Worker 提供账户接口；Pages 通过构建时生成的 `_worker.js` 把同源 `/api/*` 请求转发给 Worker。在线预览不会保存微软刷新令牌与外置登录凭据，令牌过期后需要重新登录；其余下载与启动操作仍使用界面内置数据。

## 部署组成

- **Worker `mc-npl`**：入口为 `cloudflare/src/worker.js`，绑定 `AccountsObject`（SQLite-backed Durable Object）保存当前浏览器会话的公开账户列表。
- **Pages `nether-portal-launcher`**：由 `cloudflare/scripts/build-pages.mjs` 生成带 `_worker.js` 的 `dist/` 后直接上传，Pages Function 负责转发 `/api/*` 并返回静态资源。
- **静态页面**：源文件为 `cloudflare/public/index.html`，构建脚本生成 Worker 内联的 `cloudflare/src/page.js`。
- **Cloudflare 配置**：`cloudflare/wrangler.jsonc`。

## 手动部署

```bash
node cloudflare/scripts/build-page.mjs
node cloudflare/scripts/build-pages.mjs

CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
  npx wrangler@4.177.0 deploy --config cloudflare/wrangler.jsonc

CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... \
  npx wrangler@4.177.0 pages deploy cloudflare/dist \
  --project-name mc-npl --branch main
```

## GitHub Actions

- `.github/workflows/ci.yml`：每次 Push 到 `main`、Pull Request 与手动触发时执行检查、测试与 Worker 打包校验。
- `.github/workflows/deploy-cloudflare.yml`：Push 到 `main` 且涉及 `cloudflare/`、`src/backend/accounts/`、`src/shared/` 或本工作流时自动部署 Worker 与 Pages，也可以手动触发。
- `.github/workflows/relay.yml`：每 5 小时运行一次（也可手动触发），在 GitHub Actions 中启动 `cloudflare/relay/node.mjs`，通过 SSH 隧道拿到临时 HTTPS 地址后自动更新 Worker 的 `MINECRAFT_RELAY_URL` 与 `MINECRAFT_RELAY_SECRET`；隧道断开会自动重连。微软接口会拦截 Cloudflare 出口，因此这一步是线上微软登录所必需的。

仓库 Secrets 需要配置：

| Secret | 说明 |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Cloudflare API Token，包含 Workers Scripts 与 Cloudflare Pages 编辑权限 |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 账户 ID |
| `RELAY_KEY` | Minecraft 认证中继共享密钥，与 Worker 的 `MINECRAFT_RELAY_SECRET` 保持一致 |

## 相关文档

- [Cloudflare 目录说明](../cloudflare/README.md)
- [接口文档](API.md)
- [安全说明](SECURITY.md)
- [运行与维护](OPERATIONS.md)