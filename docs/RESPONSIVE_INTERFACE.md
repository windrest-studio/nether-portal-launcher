# 响应式界面

启动器以横屏为优先设计。首页、下载、管理、社区会随窗口宽度压缩卡片密度、调整滚动方向并截断长文本；设置页在宽屏横屏保持三栏，在窄横屏与短横屏改成顶部横向分组条，在手机竖屏隐藏分组条并通过顶栏设置图标长按弹出分类面板。

## 断点与行为

| 视口 | 布局特征 | 页面变化 |
| --- | --- | --- |
| 桌面与平板横屏 | 标题栏固定在顶部，内容区在下方，导航胶囊位于标题栏中部 | 完整卡片网格、三栏设置页 |
| 手机横屏与短横屏 | 舞台按 16:9 居中，顶栏透明融入浅色背景 | 设置分组改为顶部横向滚动条；导航与控件按 `vh` 收紧 |
| 手机竖屏 | 使用紧凑单列流式布局，顶栏只保留头像与导航胶囊 | 设置页隐藏分组条，长按顶栏设置图标弹出分类列表 |
| 超窄横屏 | 首页皮肤、时钟与启动按钮相对同一舞台缩放 | 皮肤尺寸与时钟字号按 `--ls` 与 `vh` 变量调整 |

## 布局骨架

| 桌面端 1440×900 | 手机横屏 802×360 |
| --- | --- |
| [![桌面端首页布局](screenshots/home-desktop.png)](screenshots/home-desktop.png) | [![手机横屏首页布局](screenshots/home-landscape-802x360.png)](screenshots/home-landscape-802x360.png) |
| 完整标题栏与舞台布局 | 舞台居中，控件随视口高度收紧 |

- 标题栏是固定在窗口顶部的白色半透明表面，包含左侧账户区、中部导航胶囊与右侧软件信息区。
- 页面容器由 `deriveLayout()` 根据已注册导航项推导可见性；没有导航项时不渲染导航胶囊。
- 布局模式写入页面属性 `data-layout`：`stage`（首页）、`workspace`（下载/管理）、`feed`（社区）、`split`（设置）。

## 设置页分栏

设置页根据视口切换结构：

- 宽屏横屏（`> 1180px` 且高度充足）：左侧分组列表、中间详情卡片、右侧说明栏。
- 窄横屏与短横屏（横屏且宽度 `≤ 900px` 或高度 `≤ 560px`）：分组列表移到详情区上方横向滚动，`grid-template-rows: auto minmax(0, 1fr)`，详情区独立纵向滚动。
- 手机竖屏（`≤ 700px` 且竖屏）：隐藏 `.settings-side`，`.settings-page` 变成单列单行；长按顶栏设置图标 480 毫秒在图标左下方弹出 `.settings-nav-panel`，选择分组后调用 `paintGroup()` 更新详情。

![短横屏设置页：顶部分组条与独立滚动详情区](screenshots/settings-landscape-802x360.png)

<p align="center"><sub>短横屏 802×360：分组条移到详情区上方横向滚动</sub></p>

| 手机竖屏：默认单列 | 手机竖屏：长按设置图标 |
| --- | --- |
| [![手机竖屏设置页](screenshots/settings-portrait-390x844.png)](screenshots/settings-portrait-390x844.png) | [![手机竖屏长按设置图标弹出的分类面板](screenshots/settings-portrait-panel-390x844.png)](screenshots/settings-portrait-panel-390x844.png) |
| 单列占满标题栏以下空间 | 长按 480 毫秒唤出分类面板 |

```css
@media (max-width: 700px) and (orientation: portrait) {
  .settings-page { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
  .settings-side { display: none; }
}
```

## 首页舞台

首页元素相对 `.home-page` 定位：

| 元素 | 位置 | 响应式处理 |
| --- | --- | --- |
| 玩家皮肤 | 左侧中部 | 宽度使用 `clamp()`，超窄屏移出时钟列 |
| 时钟组件 | 页面中部 | 横屏按视口高度缩放，竖屏调整字距与投影 |
| 启动按钮 | 左下角 | 最小宽度与内边距随屏幕收缩 |
| 添加组件按钮 | 右下角 | 保持固定触控尺寸 |

<p align="center"><img src="screenshots/home-portrait-390x844.png" alt="手机竖屏首页布局" width="260" /></p>

<p align="center"><sub>手机竖屏 390×844：头像、导航胶囊、舞台与启动按钮</sub></p>

## 样式变量

界面主要尺寸通过 CSS 变量与媒体查询联动，常用变量包括 `--accent`、`--ls`、`--fs-xs`、`--chrome-hover`。修改响应式规则时优先调整变量与断点，不要在各个页面重复写死像素宽度。

## 检查建议

```bash
node --test tests/*.test.js
node scripts/validate.js
```

手动检查至少覆盖 1440×900、1280×720、802×360（手机横屏）、390×844（手机竖屏）四种视口，确认标题栏、导航胶囊、首页皮肤、设置页分组入口与账号面板均无遮挡或横向溢出。