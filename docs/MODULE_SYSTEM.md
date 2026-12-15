# 模块系统

前端页面按可裁剪模块组织。删除其中一个模块目录后，导航、路由与共享清单会自动失去该模块，不需要修改外壳代码；公开发布时则通过 `.publish-exclude` 按路径排除。

## 模块清单

当前模块位于 `src/frontend/modules/<id>/`：

| 模块 | 导航顺序 | 图标 | 路由 | 布局模式 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `home` | 10 | `navigation/home.svg` | `/home` | `stage` | 首页舞台、启动按钮、时钟组件与皮肤展示 |
| `download` | 20 | `navigation/download.svg` | `/download` | `workspace` | 版本、资源与整合包下载 |
| `manage` | 30 | `navigation/manage.svg` | `/manage` | `workspace` | 实例、模组、资源包、光影、世界与服务器管理 |
| `community` | 40 | `navigation/community.svg` | `/community` | `feed` | 可选社区内容流 |
| `settings` | 50 | `navigation/settings.svg` | `/settings` | `split` | 横屏分栏设置页 |

## 模块契约

每个模块目录至少包含 `manifest.js` 与 `page.js`。

```js
// src/frontend/modules/download/manifest.js
export default {
  id: 'download',
  title: '下载',
  nav: { label: '下载', icon: 'download', order: 20 },
  route: { path: '/download' },
  layout: { mode: 'workspace' },
  load: () => import('./page.js')
};
```

```js
// src/frontend/modules/download/page.js
export function renderDownload(page) {
  page.innerHTML = '<div class="download-page"></div>';
}

export const render = renderDownload;
export const onEnter = loadResources;
```

| 字段 | 要求 |
| --- | --- |
| `id` | 必须与目录名一致，且在注册表中唯一 |
| `title` | 页面标题，用于文档与界面标题 |
| `nav.order` | 决定导航排序，必须唯一 |
| `nav.icon` | 必须能通过 `hasIcon()` 解析到图标 |
| `route.path` | 深链接路径；路由同时支持 `#/download` 与 `/download` |
| `layout.mode` | 布局模式：`stage`、`workspace`、`feed`、`split` |
| `load` | 返回页面命名空间的动态导入函数 |
| `render(target)` | 把页面渲染到对应容器 |
| `onEnter()` | 首次进入后调用一次，可加载初始数据；可选 |

## 生成文件

模块目录扫描结果写入以下两个文件，禁止手动编辑：

| 文件 | 内容 |
| --- | --- |
| `src/frontend/core/manifests.js` | `MODULE_LOADERS` 映射，按模块编号懒加载页面 |
| `src/shared/modules.js` | `MODULE_IDS` 与 `DEFAULT_MODULE_ID` |

```bash
node scripts/generate-modules.js          # 重新生成
node scripts/generate-modules.js --check  # 校验生成文件是否过期
```

## 新增模块

1. 创建 `src/frontend/modules/<id>/manifest.js` 与 `page.js`。
2. 在 `page.js` 导出 `render`，需要预加载数据时再导出 `onEnter`。
3. 如果使用新图标，按 [图标系统](ICON_SYSTEM.md) 的目录约定放入素材并在 `src/frontend/icons.js` 登记。
4. 运行生成脚本刷新模块清单。
5. 运行架构检查与测试：

```bash
node scripts/generate-modules.js
node scripts/check-architecture.js
node --test tests/*.test.js
```

## 移除模块

1. 删除 `src/frontend/modules/<id>/`。
2. 如果模块带独立后端服务，删除对应 `src/backend/<service>/`。
3. 把两个路径加入 `.publish-exclude`。
4. 重新生成模块清单，确认导航与共享编号中不再出现该模块。
5. 运行 `node scripts/check-architecture.js` 与 `node scripts/publish.js`，确认公开树没有残留引用。

## 后端可选服务

属于可选模块的后端服务在 `registerApi()` 中使用动态导入。服务文件不存在时导入结果为 `null`，对应路由不注册，例如 `community` 模块被排除后 `GET /api/community` 与 `POST /api/community` 会直接返回 `404`，其余启动器功能不受影响。

## 深链接与路由

路由把 `#/download`、`/download` 与入口 hash 解析为模块编号；未知 hash 回退到默认模块（当前为 `home`）。`src/frontend/core/navigation.js` 只维护当前激活模块与导航条目顺序，标题栏不硬编码标签页列表。