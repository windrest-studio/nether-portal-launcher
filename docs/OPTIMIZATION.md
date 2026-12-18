# 性能与可靠性设计

## 界面性能

- 壁纸模糊只作用在壁纸图层，内容卡片使用自己的独立模糊表面，避免整页合成带来的额外开销。
- 导航切换与页面过渡只使用短时的 `opacity` 与 `transform` 动画，减少布局抖动。
- 首页使用签名判断是否需要重绘：只有选中账户、选中版本、选中实例或已安装版本列表变化时才重建页面。
- 模块页面在首次进入时懒加载，加载后的命名空间保存在模块缓存中，后续切换复用。
- 壁纸探测与颜色采样只在壁纸变化时执行，避免在页面切换时重复解码图片。
- 首页皮肤由 Minevo3D 渲染，three.js 与库本体在首页挂载后才动态载入，不阻塞首屏；画布不可见时库会暂停绘制，像素比最高按 2 倍处理。

## 下载可靠性

下载任务统一记录以下字段，界面任务窗口根据这些字段展示进度：

| 字段 | 说明 |
| --- | --- |
| `id` | 任务编号，用于查询与取消 |
| `status` | `queued`、`active`、`completed`、`failed`、`cancelled` |
| `receivedBytes` / `totalBytes` | 已接收字节与总字节 |
| `progress` | 0–1 的完成比例 |
| `speed` | 当前速度（字节/秒） |
| `error` | 失败原因，成功时为空 |

- 元数据提供 SHA-1 时，文件下载完成后、写入最终路径前执行校验。
- 未完成的文件使用 `.download` 后缀落盘，服务器支持 Range 请求时可从断点继续。
- 网络请求使用 `network.retryCount` 控制重试次数，并受 `network.requestTimeoutMs` 超时约束。
- 取消任务只停止未完成项，已完成的文件保持有效，便于稍后重新入队。

## 内容组织

资源搜索、详情、安装与索引由内容服务负责；下载队列逻辑留在下载服务中。界面任务窗口只渲染进度与操作按钮，不承载资源安装规则。模组冲突检查由独立服务汇总健康状态，再随实例接口返回。

## 文件与命名

- 仓库不保留带有通用完成标记、补丁或临时汇总含义的文件名。
- 文件命名应直接说明职责，例如 `taskDetails`、`resourceCatalog`、`downloadQueue`、`interfaceProfile`、`skinHead`、`skinViewer`。
- 运行数据、构建产物和本地缓存分别放在 `.runtime/`、`.dist/`、`.cache/`、`target/`，由 `.gitignore` 统一忽略。

## 校验命令

```bash
node scripts/validate.js
node scripts/check-architecture.js
node --test tests/*.test.js
```

`validate.js` 会递归读取 `.js`、`.json`、`.html`、`.css`、`.md` 文件，既检查文案禁词，也通过 `node --check` 验证所有 JS 文件语法。`check-architecture.js` 还会确认生成的模块清单没有过期。