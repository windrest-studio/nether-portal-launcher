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

在 Cloudflare Worker `npl-preview` 上配置两个变量/机密：

```bash
npx wrangler secret put MINECRAFT_RELAY_URL --config cloudflare/wrangler.jsonc
npx wrangler secret put MINECRAFT_RELAY_SECRET --config cloudflare/wrangler.jsonc
```

- `MINECRAFT_RELAY_URL`：中继的根地址，例如 `https://auth-relay.example.com`。
- `MINECRAFT_RELAY_SECRET`：与中继的 `RELAY_KEY` 保持一致的共享密钥。

未配置中继时，本地启动器仍可直接连接官方接口；在线预览会给出明确的拦截提示，不再展示原始 HTML 错误页。
