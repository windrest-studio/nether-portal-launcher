# 资源提供方

启动器把官方版本数据与第三方内容站分开接入：Minecraft 版本安装走 Mojang 元数据，模组、整合包、光影与控制布局由内容服务按来源聚合。

## 来源能力

| 来源 | 鉴权 | 能力 | 说明 |
| --- | --- | --- | --- |
| Mojang 元数据 | 不需要 | 版本清单、版本 JSON、客户端与依赖库下载、资源索引 | 支持按 SHA-1 校验，基础地址可配置 |
| Modrinth | 不需要 | 搜索、详情、版本文件、整合包清单 | 支持按类型、游戏版本与加载器筛选 |
| CurseForge | 需要 `CURSEFORGE_API_KEY` | 搜索、详情与文件下载 | 未设置密钥时自动停用，不影响其他来源 |
| Fabric Meta | 不需要 | Fabric 加载器版本与配置 | 供版本安装与整合包解析使用 |
| Quilt Meta | 不需要 | Quilt 加载器版本 | 供版本安装与整合包解析使用 |
| Forge / NeoForge Maven | 不需要 | 加载器版本元数据 | 通过 Maven `maven-metadata.xml` 查询 |

## 搜索流程

```mermaid
flowchart TD
  Query["搜索条件<br/>category · q · sort · version · loader · source"] --> Resolve{"source"}
  Resolve -->|modrinth 或 auto| MR["Modrinth /v2/search"]
  Resolve -->|curseforge 或 auto| Key{"CURSEFORGE_API_KEY 是否存在"}
  Key -->|存在| CF["CurseForge /v1/mods/search"]
  Key -->|缺失| Skip["跳过 CurseForge"]
  MR --> Merge["合并并去重"]
  CF --> Merge
  Skip --> Merge
  Merge --> Cards["返回卡片数据"]
```

- `category` 支持 `mods`、`modpacks`、`shaders`、`controls`。
- `sort` 默认 `latest`，下载页可切换最新与热门。
- `source` 默认 `auto`，按 `content.preferredSources` 顺序查询；明确指定 `modrinth` 或 `curseforge` 时只查对应站点。
- 搜索词为空时仍按筛选条件返回列表，用于“最新”“热门”等默认视图。

## 官方版本安装

`POST /api/minecraft/install-plan` 先把版本 JSON 展开为文件计划：

1. 读取版本清单并定位目标版本 JSON。
2. 解析 `libraries`，按当前操作系统与特性规则过滤依赖库。
3. 计算客户端 jar、依赖库、资源索引、资源对象与本地库解压目标路径。
4. 返回每个文件的大小、SHA-1 与目标路径，供下载队列执行。

确认安装后 `POST /api/minecraft/install` 逐项下载并校验，原生库按版本 JSON 的 `extract` 规则解压到版本目录下的 `natives` 文件夹。

## 已安装内容索引

资源安装完成后写入 `.runtime/content-index.json`，每条记录包含：

| 字段 | 说明 |
| --- | --- |
| `id` | 索引记录编号 |
| `source` | 来源站点或 `official` |
| `category` | 资源类别 |
| `name` / `version` | 展示名称与版本号 |
| `filename` / `path` | 文件名与实例中的相对路径 |
| `hash` | 可用时记录内容 SHA-1 |
| `installedAt` | 安装时间（ISO 8601） |

`POST /api/content/remove` 会先定位索引记录对应的文件，删除后同步更新索引。整合包解析失败或资源版本与所选游戏版本不匹配时会返回错误说明，不会写入不完整记录。

## 凭据与网络

- CurseForge 密钥只从环境变量 `CURSEFORGE_API_KEY` 读取，不写入配置文件或仓库。
- 外部请求域名需要在 `security.contentSecurityPolicy` 的 `connect-src` 中允许；新增内容源时同时检查 CSP、`content.*` 地址配置与界面来源选择项。
- 下载并发数、超时与重试在 `network` 配置与设置页“网络和 Internet”中控制。