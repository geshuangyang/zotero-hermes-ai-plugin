# 杨梅助手（Yangmei）

[![Zotero](https://img.shields.io/badge/Zotero-7-green?style=flat-square&logo=zotero&logoColor=CC2936)](https://www.zotero.org)
[![Platform](https://img.shields.io/badge/platform-macOS-black?style=flat-square)](#系统要求)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=flat-square)](LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/geshuangyang/zotero-hermes-ai-plugin?style=flat-square)](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases)

在 Zotero 7 里读 PDF 时，用本机 [Hermes Agent](https://hermes-agent.nousresearch.com/) 针对当前论文提问：带着选区与元数据回答，保留思考过程，并把对话自动写回文献笔记，方便下次打开继续看。

[简体中文](README.md) | [English](doc/README-en.md)

> **本期正式支持：macOS。** Linux / Windows 暂不承诺。

## 对你有什么用

读论文时不必来回切换聊天工具：在阅读器里选一段难懂的公式或段落，点「问问杨梅」，回答会留在对话窗，并自动进该文献的「杨梅助手 · 对话记录」笔记——下次打开同一篇论文还能从笔记或窗口恢复上下文。Hermes 还可关联你本机的 memory（学习进度、研究方向），让回答更贴合你自己的知识积累。

## 知识流（从 PDF 到笔记）

```mermaid
flowchart LR
  PDF[PDF选区与文献元数据] --> Ask[你的提问]
  Ask --> Hermes[Hermes_Agent]
  Hermes --> Mem[可选_Memory]
  Mem --> Hermes
  Hermes --> Stream[流式思考与回答]
  Stream --> Chat[杨梅聊天窗口]
  Chat --> Note[文献对话笔记]
```

1. **输入**：当前 PDF 的标题/摘要等元数据、你选中的文字、近期对话  
2. **推理**：本机 Hermes 调用你配置的模型；完整模式下可读写 memory  
3. **输出**：聊天窗口实时展示思考与回答（Markdown / 公式 / 图）  
4. **沉淀**：自动写入该条目下的对话笔记，便于回顾与同步（随 Zotero 笔记走）

## 插件架构

```mermaid
flowchart TB
  subgraph zotero [Zotero_7]
    Reader[PDF阅读器入口]
    Win[独立聊天窗口]
    Prefs[偏好设置]
    Notes[条目笔记]
  end
  subgraph bridge [本机文件桥]
    In[incoming查询JSON]
    Out[outgoing进度与回复JSON]
  end
  subgraph hermes [Hermes_Agent]
    CLI["hermes -z oneshot"]
    LLM[你配置的模型]
    Memory[Hermes_Memory]
  end
  Reader --> Win
  Prefs --> Win
  Win --> In
  Win --> CLI
  CLI --> LLM
  CLI --> Memory
  CLI --> Out
  Out --> Win
  Win --> Notes
```

杨梅通过 **文件桥 + `hermes -z`** 与 Agent 协作：插件写入查询 JSON 并拉起 oneshot；Agent 按约定更新 progress / 最终 reply 文件；插件轮询后渲染。这是有意采用的集成方式（软协议），因此需要本机 Hermes 已正确安装并完成 `setup`。

## 功能一览

- **阅读器入口**：工具栏按钮、选区菜单「问问杨梅」→ **独立聊天窗口**（不是条目侧栏）
- **思考过程**：回复完成后仍可展开查看
- **富文本**：Markdown、公式、SVG / 数据图（`chart`）
- **对话笔记**：每个文献一份自动维护的对话记录；独立 PDF 附件则为关联的顶层笔记

## 系统要求

- macOS
- [Zotero 7](https://www.zotero.org/download/)
- 本机 [Hermes Agent CLI](https://hermes-agent.nousresearch.com/docs/getting-started/installation)（需能运行 `hermes -z`），并完成模型配置（如 `hermes setup` / `hermes model`）

默认回复语言为**中文**（由插件侧提示词约定）。

## 安装

### 1. 安装并配置 Hermes

参见官方文档：[Installation](https://hermes-agent.nousresearch.com/docs/getting-started/installation)。装好后执行配置（示例）：

```bash
hermes setup
# 或
hermes model
```

确认终端里 `which hermes` 有输出。若用 GUI 打开的 Zotero 找不到命令，请在插件偏好里填 Hermes 的**绝对路径**（常见如 `~/.local/bin/hermes`）。

### 2. 安装杨梅插件

1. 打开 [Releases](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases) 下载最新 `.xpi`
2. Zotero：工具 → 插件 → 齿轮 → **从文件安装插件…**，选择该 `.xpi`
3. 按需重启 Zotero；在 **编辑 → 设置 → 杨梅助手** 中确认 Hermes 路径（可用「测试 Hermes」）

最新正式版：https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases/latest

### 3. 开始对话

1. 在阅读器中打开一篇 PDF  
2. 点工具栏杨梅按钮，或选中文字后点「问问杨梅」  
3. 在独立窗口中提问；回复后可在该文献的子笔记中看到「杨梅助手 · 对话记录」

更多问题见 [故障排查](doc/troubleshooting.md)。

## 开发

```bash
git clone https://github.com/geshuangyang/zotero-hermes-ai-plugin.git
cd zotero-hermes-ai-plugin
npm install
cp .env.example .env   # 填入本机 Zotero 二进制与开发 profile
npm start              # 开发模式
npm run build          # 产出 XPI
```

见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 许可证

[AGPL-3.0-or-later](LICENSE)

## 致谢

- [zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template) / [zotero-plugin-scaffold](https://github.com/northword/zotero-plugin-scaffold)
- [Hermes Agent](https://github.com/NousResearch/hermes-agent)
