# 故障排查

## 系统要求

当前正式支持 **macOS + Zotero 7 + 本机 Hermes CLI**。请先确认已按 [Hermes 安装文档](https://hermes-agent.nousresearch.com/docs/getting-started/installation) 安装，并完成 `hermes setup` / `hermes model`。

## 提示找不到 Hermes / 无法启动

1. 在「终端」中运行 `which hermes` 与 `hermes -z "ping"`，确认 CLI 本身可用。  
2. **从启动台打开的 Zotero** 往往没有终端里的 PATH，导致只写 `hermes` 会失败。请在 **编辑 → 设置 → 杨梅助手** 中填写绝对路径，例如：
   - `~/.local/bin/hermes`
   - 或 `which hermes` 打印出的完整路径  
3. 使用偏好里的「测试 Hermes」。失败时按窗口内提示检查路径与权限。

## 发送后一直「思考中」或超时

- 模型/网络慢：在偏好「高级」中增大「无响应超时」。  
- Hermes 未写完 reply 文件：确认 Agent 能正常 `-z` oneshot；查看偏好中的桥接目录（默认 `~/.hermes/zotero-bridge`）是否可写。  
- 完整模式会使用 memory，首次可能更慢，可先试「快速模式」。

## 必须先打开 PDF

杨梅从**阅读器**取当前论文。请先在阅读器中打开 PDF，再点工具栏按钮或选区菜单。仅在文献列表选中条目、未打开阅读器时，无法获取上下文。

## 找不到对话笔记

- **普通文献条目**：子笔记标题类似「杨梅助手 · 对话记录」，带 `yangmei-chat` 标签。  
- **没有父条目的独立 PDF**：笔记在库顶层，并通过「相关」与附件互链，不会作为附件的子笔记。  
- 笔记由插件自动维护，手动大改可能在下次对话后被覆盖。

## 回答总是中文

当前版本由插件提示词约定默认中文回答，暂无界面语言开关。

## 仍无法解决

请附上：macOS 版本、Zotero 版本、Hermes 安装方式、`which hermes` 输出，以及插件偏好中的 Hermes 路径（可打码个人目录中间段），到仓库 [Issues](https://github.com/geshuangyang/zotero-hermes-ai-plugin/issues) 反馈。
