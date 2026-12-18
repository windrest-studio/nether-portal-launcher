# 图标系统

前端图标统一存放在 `src/frontend/assets/icons/`，按用途分成五个子目录，文件名不再使用 `ui_`、`ic_` 前缀。所有页面必须通过 `src/frontend/icons.js` 的 `icon(name)`、`assetIconUrl(name)` 或 `loaderLogoUrl(loader)` 取用图标，不直接拼接散落路径。

## 目录结构

```text
src/frontend/assets/icons/
├─ navigation/   首页、下载、管理、社区、设置五个标签页图标
├─ actions/      搜索、筛选、链接、关闭、刷新、播放、暂停、终端、时钟、
│                上传、删除、地球、插件、复制、信息、可见性、菜单、更多、
│                分享、编辑、锁定、代码
├─ content/      加号、排序三角、@、话题标签、图片、对勾、点赞、评论
├─ blocks/       草方块、泥土、命令方块、圆石
├─ brand/        brand.svg 品牌图形
└─ loaders/      fabric.png、forge.png、quilt.png 加载器徽章
```

| 分类 | 文件 | 使用场景 |
| --- | --- | --- |
| `navigation/` | `home.svg`、`download.svg`、`manage.svg`、`community.svg`、`settings.svg` | 标题栏导航胶囊与模块清单 |
| `actions/` | `search.svg`、`filter.svg`、`close.svg`、`play.svg`、`pause.svg` 等 | 按钮、工具条、卡片操作 |
| `content/` | `plus.svg`、`check.svg`、`heart.svg`、`comment.svg` 等 | 内容卡片与社区互动 |
| `blocks/` | `grass.png`、`dirt.png`、`command-block.png`、`cobblestone.png` | 实例图标、版本切换与资源兜底图 |
| `brand/` | `brand.svg` | 品牌标识与软件信息区域 |
| `loaders/` | `fabric.png`、`forge.png`、`quilt.png` | 版本与下载卡片上的加载器徽章 |

## 解析规则

`src/frontend/icons.js` 维护两层映射：

1. **本地素材表 `assetIcons`**：把图标名映射到 `assets/icons/` 下的相对路径。命中后输出 `<img class="icon icon-img" src="/assets/icons/...">`，由 CSS 控制尺寸并对齐 `currentColor` 所在容器。
2. **内联定义库 `definitions`**：本地素材未覆盖的符号使用 24×24 线稿路径，例如账户、皮肤、Java、内存、窗口、语言、备份、盾牌、服务器、包裹、光影、文件夹、键盘、火花、速度、沙漏和失败图标，直接输出 `<svg class="icon">`。

加载器徽章由 `loaderLogos` 维护，目前提供 `fabric`、`forge`、`quilt` 三张品牌图；`neoforge` 暂无独立品牌图，回退到拼图块通用图标。`loaderLogoUrl()` 返回空串时，调用方只显示加载器名称文字。

## 调用方式

```js
import { icon, assetIconUrl, hasIcon, loaderLogoUrl } from '../icons.js';

const markup = icon('search', { label: '搜索' });
const check = hasIcon('download');          // true
const background = assetIconUrl('grass');   // /assets/icons/blocks/grass.png
const badge = loaderLogoUrl('fabric');      // /assets/icons/loaders/fabric.png
```

## 约定

- 新增图标先确定分类目录，再在 `assetIcons` 登记；只有确实没有本地素材时才往 `definitions` 补路径。
- 导航图标只使用图形，不在胶囊内嵌文字标签；选中态通过 CSS 的 `--accent` 与描边样式切换。
- 图标文件名使用小写英文和连字符，按用途放入对应分类目录，不使用来源前缀。
- 修改模块图标、图标目录或 `icons.js` 后运行以下检查：

```bash
node --test tests/architecture.test.js
node scripts/check-architecture.js
node scripts/validate.js
```

`tests/architecture.test.js` 会遍历模块清单，确认每个模块声明的 `nav.icon` 都能通过 `hasIcon()` 解析；`scripts/check-architecture.js` 在架构层面再次校验图标覆盖情况。