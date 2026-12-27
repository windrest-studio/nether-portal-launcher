# Minecraft 认证中继

`api.minecraftservices.com/authentication/login_with_xbox` 会拦截来自 Cloudflare Workers 出口的请求，返回 Azure Front Door 的 403 HTML 页面。微软账号登录的前三步不受影响，最后换取 Minecraft 令牌以及之后的所有权、档案接口需要经由非 Cloudflare 网络访问。

这个中继只转发三个固定接口，不记录请求体：

- `POST /authentication/login_with_xbox`
- `GET /entitlements/mcstore`
- `GET /minecraft/profile`

## 运行方式

Node 服务器：

```bash
RELAY_KEY=换成足够长的随机字符串 PORT=8789 node cloudflare/relay/node.mjs
```

放到公网时建议放在 HTTPS 反向代理后面，例如 Caddy 或 Nginx。Deno Deploy 可以直接把 `deno.js` 作为入口，并在环境变量里添加 `RELAY_KEY`。

## 接到在线预览

Cloudflare Worker `mc-npl` 读取两个机密：

- `MINECRAFT_RELAY_URL`：中继根地址。
- `MINECRAFT_RELAY_SECRET`：与中继 `RELAY_KEY` 一致的共享密钥。

可以在仓库 `.github/workflows/relay.yml` 中自动维护：工作流在 GitHub Actions runner 上运行 `node.mjs`，通过 Serveo SSH 隧道暴露临时 HTTPS 地址，拿到地址后用 `wrangler secret put` 写入 Worker，然后持续保持隧道；隧道断开时会自动重连并更新地址。仓库需要配置 `RELAY_KEY` Secret，并使用已有的 `CLOUDFLARE_API_TOKEN` 与 `CLOUDFLARE_ACCOUNT_ID`。

手动配置固定中继时，在 Worker `mc-npl` 上执行：

```bash
npx wrangler secret put MINECRAFT_RELAY_URL --config cloudflare/wrangler.jsonc
npx wrangler secret put MINECRAFT_RELAY_SECRET --config cloudflare/wrangler.jsonc
```

长期使用建议把中继放到自己的 VPS 或 Deno Deploy 上固定域名；Actions + 隧道方案适合当前免费在线预览场景。未配置中继时，本地启动器仍可直接连接官方接口；在线预览会给出明确的拦截提示，不再展示原始 HTML 错误页。

可通过以下接口检查在线预览的 Worker 是否已经能访问中继（返回 `reachable: true` 且上游返回 JSON 401 即正常）：

```text
GET https://mc-npl.pages.dev/api/health?probe=relay
```
