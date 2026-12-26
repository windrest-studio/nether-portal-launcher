# 安全说明

## 账户与令牌

- 账户数据统一经过保管库服务写入 `.runtime/accounts.vault.json`，文件内容为加密结果。
- Microsoft 登录令牌与外部认证令牌不写入普通状态文件，也不进入 `GET /api/state` 或 `GET /api/accounts` 的返回体。
- 保管库口令优先从环境变量 `NPL_VAULT_PASSPHRASE` 读取，不写入仓库或配置文件。
- 公开账户列表只包含名称、类型、UUID、登录方式说明、公开皮肤信息与令牌状态，不返回 `accessToken`、`refreshToken` 或内部客户端编号。
- 微软、外置登录和离线皮肤会在登录时下载为 PNG data URL 后存入加密保管库，头像裁剪读取本地副本，不依赖第三方头像服务。

## 本地服务访问控制

- 默认只监听 `127.0.0.1:34317`，不对局域网开放。
- 路由层检查 `Host` 请求头，只允许 `security.allowedHosts` 中的主机名；其他 Host 返回 `403 Host is not allowed`。
- 未知 `/api/*` 路径返回 `404`，静态文件服务拒绝路径穿越，`/shared/*` 只映射到 `src/shared`。

## 浏览器安全响应头

静态页面与资源响应由本地服务附加以下头部：

| 响应头 | 作用 |
| --- | --- |
| `Content-Security-Policy` | 限制脚本、样式、图片、连接与嵌入来源，禁止 `object`、`base` 与框架嵌入 |
| `Cross-Origin-Opener-Policy` | 隔离窗口引用，限制跨源窗口访问 |
| `Cross-Origin-Embedder-Policy` | 要求跨源资源显式允许嵌入 |
| `Origin-Agent-Cluster` | 让页面运行在独立来源代理簇 |
| `X-Content-Type-Options: nosniff` | 禁止浏览器猜测 MIME 类型 |
| `Referrer-Policy` | 跨站请求不携带完整来源地址 |

CSP 的关键取值：

```text
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https: http:;
connect-src 'self' https://piston-meta.mojang.com https://resources.download.minecraft.net https://api.modrinth.com ...;
object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none';
```

新增外部服务时，需要同时更新 `config/npl.default.json` 的 `security.contentSecurityPolicy` 与 `content.*` 地址配置，避免界面请求被浏览器拦截。

## 内容下载校验

- Mojang 版本数据与资源提供方元数据给出 SHA-1 时，文件写入最终路径前会完成校验，校验失败任务标记为失败并保留错误信息。
- 未完成文件统一使用 `.download` 后缀，避免未校验文件被误当作可用资源。
- 本地资源删除只作用于内容索引中登记且位于目标实例目录内的文件。
- 来自用户的 HTML 内容在写入界面前经过 `sanitize.js` 转义或净化，社区文本、评论与账户名称不作为原始 HTML 注入。

## 凭据与配置

- CurseForge 密钥只通过 `CURSEFORGE_API_KEY` 环境变量提供，不写入被跟踪文件。
- `GET /api/settings` 返回配置前调用 `redactConfig()`，客户端编号、认证字段与密钥不会原样下发。
- 建议定期检查 `.runtime/` 目录权限，不要把运行数据、保管库文件或日志提交到仓库。

## 变更检查清单

- [ ] 新接口只接受 JSON 对象并校验必要字段。
- [ ] 新静态目录不会泄露 `.git`、`.runtime` 或配置文件。
- [ ] 新外部域名已加入 CSP 与配置说明。
- [ ] 用户输入进入 DOM 前经过净化或转义。
- [ ] 令牌与密钥不出现在接口响应、日志与提交内容中。