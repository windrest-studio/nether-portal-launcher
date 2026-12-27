# Minecraft 认证中继

`api.minecraftservices.com/authentication/login_with_xbox` 会拦截来自 Cloudflare Workers 出口的请求，返回 Azure Front Door 的 403 HTML 页面。微软账号登录的前三步不受影响，最后换取 Minecraft 令牌以及之后的所有权、档案接口需要经由非 Cloudflare 网络访问。

这个中继只转发三个固定接口，不记录请求体：

- `POST /authentication/login_with_xbox`
- `GET /entitlements/mcstore`
- `GET /minecraft/profile`

## 在线预览的部署方式

主中继部署在 Netlify Functions：

- 地址：`https://mc-npl-relay.netlify.app/api/minecraft-services`
- 函数入口：`cloudflare/relay/netlify/functions/minecraft-services.mjs`
- 站点配置：`cloudflare/relay/netlify.toml`
- 自动部署：`.github/workflows/deploy-netlify-relay.yml`
- Netlify 环境变量：`RELAY_KEY`（Functions 作用域）

代码更新后，推送到 `main` 会自动重新部署 Netlify 中继；也可以在 Actions 里手动触发 `Deploy Netlify Relay`。仓库需要配置 `NETLIFY_AUTH_TOKEN` 与 `NETLIFY_SITE_ID` 两个 Secret。

本地手动部署：

```bash
cd cloudflare/relay
npx netlify-cli deploy --prod --dir public --functions netlify/functions \
  --site "$NETLIFY_SITE_ID" --auth "$NETLIFY_AUTH_TOKEN" --no-build
```

## Cloudflare Worker 配置

Worker `mc-npl` 读取以下机密：

- `MINECRAFT_RELAY_URL`：主中继根地址，当前为 `https://mc-npl-relay.netlify.app`。
- `MINECRAFT_RELAY_SECRET`：与中继 `RELAY_KEY` 一致的共享密钥。
- `MINECRAFT_RELAY_FALLBACK_URL`：可选备用中继根地址，支持逗号或空白分隔多个地址。
- `MINECRAFT_RELAY_EXTRA_URLS`：可选额外中继根地址，同样支持多个地址。

Worker 按顺序尝试中继：如果某个中继返回 Azure Front Door 的拦截 HTML、自身 5xx 或网络错误，会自动切换到下一个；全部被拦截时返回明确提示。未配置中继时，本地启动器仍直接连接官方接口。

手动设置 Worker Secrets：

```bash
npx wrangler secret put MINECRAFT_RELAY_URL --config cloudflare/wrangler.jsonc
npx wrangler secret put MINECRAFT_RELAY_SECRET --config cloudflare/wrangler.jsonc
npx wrangler secret put MINECRAFT_RELAY_FALLBACK_URL --config cloudflare/wrangler.jsonc
```

### 备用线路

`.github/workflows/relay.yml` 每 5 分钟检查一次主中继健康状态：

- 主中继正常时直接退出，不启动隧道。
- 主中继不可用时，在 GitHub Actions runner 上启动 `node.mjs`，通过 Serveo SSH 隧道暴露临时 HTTPS 地址，并用 `wrangler secret put` 写入 `MINECRAFT_RELAY_FALLBACK_URL`；隧道断开会自动重连。
- 主中继连续 3 次健康检查恢复后，结束备用进程。备用线路只是容灾手段，主链路始终是 Netlify Functions。

健康检查接口会按顺序返回每个中继的状态，`active` 表示当前可用的中继下标：

```text
GET https://mc-npl.pages.dev/api/health?probe=relay
```

## 自托管 Node 中继

```bash
RELAY_KEY=换成足够长的随机字符串 PORT=8789 node cloudflare/relay/node.mjs
```

放到公网时建议放在 HTTPS 反向代理后面，例如 Caddy 或 Nginx，然后把公网地址填到 `MINECRAFT_RELAY_URL` 或 `MINECRAFT_RELAY_EXTRA_URLS`。
