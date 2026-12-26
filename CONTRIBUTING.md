# 参与开发

## 开发环境

- Node.js 22 或更高版本。
- 仓库没有第三方运行时依赖，克隆后可直接运行 `npm start` 与测试命令。
- 在线预览相关的 Worker 与 Pages 构建脚本位于 `cloudflare/scripts/`，使用方法见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)。

## 本地检查

提交改动前依次执行：

```bash
npm run check
node scripts/check-architecture.js
npm test
```

涉及静态页面的改动可以再运行 `npm run production-test`；涉及 Cloudflare 预览时运行：

```bash
node cloudflare/scripts/build-page.mjs
node cloudflare/scripts/build-pages.mjs
```

## 提交约定

- 提交信息使用 Conventional Commits 前缀，例如 `feat(accounts): ...`、`fix(launcher): ...`、`docs: ...`、`ci: ...`。
- 一次提交只处理一类改动，提交说明写清具体变化，不写空泛表述。
- 不要提交 `.runtime/`、`.dist/`、`node_modules/`、`engine/`、`cloudflare/src/page.js` 或 `cloudflare/dist/`。
- 新增或删除前端模块后运行 `node scripts/generate-modules.js`，不要手改 `src/shared/modules.js`。
- 修改第三方组件或引入新依赖前确认许可证兼容，并保留原有版权声明。

## Pull Request

- 说明改动目的、影响范围与验证结果。
- 界面或交互改动建议附截图或录屏。
- 不要在 Issue、Pull Request 或截图中暴露密码、令牌、Cookie 等凭据。