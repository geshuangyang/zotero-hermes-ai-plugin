# 杨梅助手（Yangmei）

[![Zotero](https://img.shields.io/badge/Zotero-7-green?style=flat-square&logo=zotero&logoColor=CC2936)](https://www.zotero.org)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=flat-square)](LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/geshuangyang/zotero-hermes-ai-plugin?style=flat-square)](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases)

基于 [Hermes](https://github.com/NousResearch/hermes-agent) 的 Zotero 7 AI 研究学习伴侣：在阅读论文时侧边栏对话、保留思考过程，并把对话自动写入文献子笔记。

[简体中文](README.md) | [English](doc/README-en.md)

## 功能

- **侧边栏对话**：针对当前打开的 PDF / 文献提问，带上标题、摘要与选中文本等上下文
- **思考过程**：回复完成后仍可展开查看模型思考内容
- **富文本渲染**：Markdown、公式、SVG / 图表等在聊天面板中渲染
- **对话笔记**：每个文献一条「杨梅助手 · 对话记录」子笔记；自动保存与恢复；笔记内 Markdown 排版与嵌入图片

## 依赖

- [Zotero 7](https://www.zotero.org/download/)
- 本机已安装并可调用的 [Hermes CLI](https://github.com/NousResearch/hermes-agent)（或在插件偏好设置中指定路径）

## 安装

1. 打开 [Releases](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases) 下载最新 `.xpi`
2. 在 Zotero 中：工具 → 插件 → 齿轮图标 → Install Plugin From File…，选择该 `.xpi`
3. 重启 Zotero（如需要），在偏好设置中确认 Hermes 路径
4. 打开任意 PDF，使用侧边栏中的杨梅助手开始对话

直接安装链接（最新正式版）：

https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases/latest

## 开发

```bash
git clone https://github.com/geshuangyang/zotero-hermes-ai-plugin.git
cd zotero-hermes-ai-plugin
npm install
cp .env.example .env   # 填入本机 Zotero 二进制与开发 profile 路径
npm start              # 开发模式（热重载）
npm run build          # 产出 .scaffold/build 下的 XPI
```

更多说明见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

本项目以 [AGPL-3.0-or-later](LICENSE) 开源。

## 致谢

- 基于 [zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template) 与 [zotero-plugin-scaffold](https://github.com/northword/zotero-plugin-scaffold)
- 运行时依赖 [Hermes](https://github.com/NousResearch/hermes-agent) 等开源组件
