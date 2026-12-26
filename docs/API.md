# 接口文档

所有接口位于本地服务的 `/api/*` 路径下，请求与响应均使用 `application/json; charset=utf-8`，响应头带 `cache-control: no-store`。接口只接受 `Host` 为 `127.0.0.1` 或 `localhost` 的请求，其他 Host 返回 `403`。

## 通用约定

| 项目 | 说明 |
| --- | --- |
| 请求方法 | 查询使用 `GET`，变更使用 `POST` |
| 请求体 | `POST` 使用 JSON 对象；空请求体按 `{}` 处理 |
| 成功响应 | 返回业务对象本身，状态码 `200` |
| 错误响应 | 返回 `{ "error": "错误说明" }`，未捕获异常为 `500` |
| 未知接口 | `/api/*` 下未注册路径返回 `404` |
| 静态文件 | 非 `/api/*` 请求由 `src/frontend` 提供，`/shared/*` 映射到 `src/shared` |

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

## 状态与设置

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 返回服务名称、版本与当前时间 |
| `GET` | `/api/state` | 返回应用信息、账户、已安装版本、下载、实例、服务器、设置与内容索引 |
| `GET` | `/api/settings` | 返回脱敏后的配置与用户设置快照 |
| `POST` | `/api/settings` | 更新单个设置分组 |
| `GET` | `/api/interface/profile` | 返回主题、强调色、布局、背景与动态效果配置 |

更新设置示例：

```json
{
  "group": "appearance",
  "values": {
    "theme": "light",
    "accentColor": "#48BDFB",
    "language": "zh-CN"
  }
}
```

## 账户

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/accounts` | 列出公开账户资料，不包含令牌 |
| `POST` | `/api/accounts` | 执行 `offline`、`select`、`remove`、`refresh` 动作 |
| `POST` | `/api/accounts/microsoft/device` | 申请 Microsoft 设备码登录信息 |
| `POST` | `/api/accounts/microsoft/poll` | 使用设备码轮询登录结果 |
| `POST` | `/api/accounts/yggdrasil` | 添加兼容 Yggdrasil 的外部认证账户 |
| `POST` | `/api/accounts/yggdrasil/meta` | 读取 Yggdrasil API 根地址的元数据与服务器名称 |

离线账户请求体：

```json
{
  "action": "offline",
  "name": "PlayerName",
  "skin": null,
  "model": "steve"
}
```

设备码轮询请求体为 `{ "deviceCode": "..." }`；登录完成后账户自动写入保管库，返回公开账户列表。刷新令牌使用 `{ "action": "refresh", "id": "账户 ID" }`。

外置登录请求体：

```json
{
  "serverName": "LittleSkin",
  "serverUrl": "https://littleskin.cn/api/yggdrasil",
  "username": "user@example.com",
  "password": "******"
}
```

`serverUrl` 填写 Yggdrasil API 根地址即可，后端会在其后拼接 `/authserver`、`/sessionserver`；即使误填带 `/authserver` 的地址也会自动去掉。`serverName` 可留空，后端会先读取根地址元数据并自动填入。元数据探测请求体为 `{ "serverUrl": "..." }`。

微软设备码登录在 `accounts.microsoftClientId` 留空时使用 Minecraft 官方启动器的公开 Live Connect 客户端编号；填入 Azure 应用 GUID 时改走 `login.microsoftonline.com/<tenant>/oauth2/v2.0` 设备码流程。登录成功后保存 Microsoft 令牌、Xbox / Minecraft 档案与皮肤 PNG 数据，并记录 `expiresAt`。

## Minecraft 版本与启动

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/minecraft/versions` | 返回已知版本列表；带 `force=true` 时强制刷新元数据 |
| `POST` | `/api/minecraft/install-plan` | 根据 `versionId` 返回版本安装文件计划 |
| `POST` | `/api/minecraft/install` | 按计划安装客户端、依赖库、资源索引与本地库 |
| `POST` | `/api/minecraft/launch-plan` | 返回 Java 命令、类路径、资源路径、游戏目录与参数计划 |
| `POST` | `/api/minecraft/launch` | 使用账户、实例与运行设置启动本地 Java 进程 |

```bash
curl -s -X POST http://127.0.0.1:34317/api/minecraft/launch-plan \
  -H 'content-type: application/json' \
  -d '{"versionId":"1.20.1","accountId":"<id>"}'
```

## 内容与资源

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/content/resources` | 搜索资源，支持 `category`、`q`、`sort`、`version`、`loader`、`source` 参数 |
| `GET` | `/api/content/details` | 查询资源详情；参数为 `source`、`id`、`category` |
| `POST` | `/api/content/install` | 下载并登记一个资源文件 |
| `POST` | `/api/content/remove` | 删除已登记的资源文件并更新索引 |
| `POST` | `/api/content/modpack` | 解析整合包清单与模组列表 |
| `GET` | `/api/content/loaders` | 按 `gameVersion` 查询可用加载器元数据 |

`category` 取值与下载页一致：`mods`、`modpacks`、`shaders`、`controls`；`source` 支持 `auto`、`modrinth`、`curseforge`。CurseForge 需要服务端设置 `CURSEFORGE_API_KEY`。

## 下载队列

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/downloads` | 返回任务列表：状态、已收字节、总字节、进度、速度与错误 |
| `POST` | `/api/downloads` | 当前支持 `{ "action": "cancel", "id": "..." }` |

取消只停止未完成任务，已完成的文件保持不变。

## 实例、服务器与备份

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/instances` | 返回实例列表、选中实例与模组健康摘要 |
| `POST` | `/api/instances` | 动作：`create`、`select`、`update`、`duplicate`、`remove` |
| `GET` | `/api/servers` | 返回收藏的服务器列表 |
| `POST` | `/api/servers` | 动作：`add`、`update`、`remove`、`direct-connect` |
| `GET` | `/api/backups` | 返回备份清单 |
| `POST` | `/api/backups` | 动作：`create`、`verify`、`restore`、`remove` |

实例更新使用 `patch` 字段；删除时传 `removeFiles: true` 会同时清理实例目录。备份恢复需要 `targetDirectory`。

## 社区、诊断与更新

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/community` | 社区内容流；参数 `filter` 支持 `recommended`、`hot`、`following`、`topic`，`sort` 支持 `latest`、`hot` |
| `POST` | `/api/community` | 动作：`create`、`like`、`comment`；社区模块被排除时整个路由不注册 |
| `GET` | `/api/diagnostics` | 返回 Java、磁盘、网络与崩溃摘要；可带 `javaPath`、`gameDirectory` |
| `GET` | `/api/environment` | 返回全局、自定义与优先级配置 |
| `GET` | `/api/updates` | 检查更新清单并返回是否有新版本 |

社区写入请求体：

```json
{
  "action": "create",
  "title": "整合包问题排查",
  "content": "……",
  "tags": ["整合包"],
  "images": []
}
```

## HTTP 头与静态资源

静态响应会附加安全响应头，具体取值见 [安全说明](SECURITY.md)。路径穿越会被拒绝；前端页面、样式、图标与壁纸均从 `src/frontend` 直接提供，模块脚本和共享常量通过相对路径加载。