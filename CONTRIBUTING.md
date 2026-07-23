# Contributing

感谢关注杨梅助手。欢迎 Issue 与 Pull Request。

## 范围

当前正式产品目标平台为 **macOS**。跨平台改动请在 Issue 中说明测试环境。

## 开发环境

1. 安装 Node.js（建议 LTS）、Zotero 7、本机 Hermes CLI  
2. `npm install`；复制 `.env.example` 为 `.env`  
3. `npm start` / `npm run build` / `npm test`（测试需可启动测试用 Zotero）

## 提交建议

- 改动聚焦；用户可见文案同步 `addon/locale/zh-CN` 与 `en-US`，以及 `typings/i10n.d.ts`  
- Hermes 对接变更请说明是否影响文件桥约定或 `hermes -z` 行为  

## 许可

贡献代码即同意以 [AGPL-3.0-or-later](LICENSE) 发布。
