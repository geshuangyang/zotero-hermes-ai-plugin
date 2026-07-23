# Yangmei (杨梅助手)

[![Zotero](https://img.shields.io/badge/Zotero-7-green?style=flat-square&logo=zotero&logoColor=CC2936)](https://www.zotero.org)
[![Platform](https://img.shields.io/badge/platform-macOS-black?style=flat-square)](#requirements)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=flat-square)](../LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/geshuangyang/zotero-hermes-ai-plugin?style=flat-square)](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases)

Chat about the PDF you are reading in Zotero 7 using a local [Hermes Agent](https://hermes-agent.nousresearch.com/): answers use paper context and your selection, keep the thinking process, and save the conversation into a note on that item.

[简体中文](../README.md) | [English](README-en.md)

> **Supported platform for this release: macOS only.** Linux / Windows are not promised.

## Why it helps

Stay in the reader: select a hard paragraph or formula, click **Ask Yangmei**, read the reply in a dedicated window, and find the same thread later in the item’s **Yangmei · Chat History** note. In full mode Hermes can also use your local memory (research interests, progress) so answers fit *your* context.

## Knowledge flow

```mermaid
flowchart LR
  PDF[PDF_selection_and_metadata] --> Ask[Your_question]
  Ask --> Hermes[Hermes_Agent]
  Hermes --> Mem[Optional_Memory]
  Mem --> Hermes
  Hermes --> Stream[Streaming_thinking_and_answer]
  Stream --> Chat[Yangmei_chat_window]
  Chat --> Note[Item_chat_note]
```

## Architecture

```mermaid
flowchart TB
  subgraph zotero [Zotero_7]
    Reader[PDF_reader_entry]
    Win[Standalone_chat_window]
    Prefs[Preferences]
    Notes[Item_notes]
  end
  subgraph bridge [Local_file_bridge]
    In[incoming_query_JSON]
    Out[outgoing_progress_and_reply]
  end
  subgraph hermes [Hermes_Agent]
    CLI["hermes -z oneshot"]
    LLM[Your_configured_model]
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

Yangmei talks to Hermes via a **file bridge + `hermes -z`**: the plugin writes a query JSON, starts a oneshot process, and polls progress/reply files the agent is instructed to update. This is an intentional soft protocol—Hermes must be installed and set up on the machine.

## Features

- **Reader entry points**: toolbar button and selection menu → **standalone chat window** (not the item pane sidebar)
- **Thinking process** kept after the reply finishes
- **Rich content**: Markdown, math, SVG / `chart` diagrams
- **Chat notes**: one managed note per bibliographic item; standalone PDF attachments get a related top-level note

## Requirements

- macOS
- [Zotero 7](https://www.zotero.org/download/)
- Local [Hermes Agent CLI](https://hermes-agent.nousresearch.com/docs/getting-started/installation) with working `hermes -z`, plus model setup (`hermes setup` / `hermes model`)

Default reply language is **Chinese** (plugin prompt).

## Install

### 1. Hermes

Follow [Installation](https://hermes-agent.nousresearch.com/docs/getting-started/installation), then configure the model. If GUI Zotero cannot find `hermes`, set the **absolute path** in preferences (often `~/.local/bin/hermes`).

### 2. Plugin

1. Download the `.xpi` from [Releases](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases)
2. Zotero: Tools → Add-ons → gear → **Install Add-on From File…**
3. Confirm the Hermes path under Settings → Yangmei (use **Test Hermes** if available)

Latest: https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases/latest

### 3. Chat

Open a PDF in the reader → toolbar Yangmei button (or selection menu) → ask in the window. History is saved under the item’s chat note.

See [troubleshooting](troubleshooting.md) (Chinese).

## Development

```bash
git clone https://github.com/geshuangyang/zotero-hermes-ai-plugin.git
cd zotero-hermes-ai-plugin
npm install
cp .env.example .env
npm start
npm run build
```

See [CONTRIBUTING.md](../CONTRIBUTING.md).

## License

[AGPL-3.0-or-later](../LICENSE)

## Acknowledgements

[zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template), [zotero-plugin-scaffold](https://github.com/northword/zotero-plugin-scaffold), [Hermes Agent](https://github.com/NousResearch/hermes-agent).
