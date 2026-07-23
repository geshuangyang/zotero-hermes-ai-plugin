# Contributing

感谢关注杨梅助手。欢迎 Issue 与 Pull Request。

## 开发环境

1. 安装 Node.js（建议 LTS）与 Zotero 7
2. 克隆仓库并安装依赖：`npm install`
3. 复制 `.env.example` 为 `.env`，填入本机 Zotero 二进制与开发用 profile 路径
4. 确保 Hermes CLI 可用（或在插件偏好中配置路径）
5. `npm start` 启动开发模式；`npm run build` 构建；`npm test` 运行测试（需可启动测试用 Zotero）

## 提交建议

- 保持改动聚焦；避免顺带大范围格式化
- 新功能尽量补充测试（`test/`）
- 涉及用户可见文案时同步更新 `addon/locale/zh-CN` 与 `en-US`，以及 `typings/i10n.d.ts`

## 许可

贡献代码即表示同意以项目许可证 [AGPL-3.0-or-later](LICENSE) 发布。
