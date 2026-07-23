# Yangmei (杨梅助手)

[![Zotero](https://img.shields.io/badge/Zotero-7-green?style=flat-square&logo=zotero&logoColor=CC2936)](https://www.zotero.org)
[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg?style=flat-square)](../LICENSE)
[![GitHub release](https://img.shields.io/github/v/release/geshuangyang/zotero-hermes-ai-plugin?style=flat-square)](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases)

An AI research companion for [Zotero](https://www.zotero.org/) 7, powered by [Hermes](https://github.com/NousResearch/hermes-agent). Chat about the paper you are reading, keep the model’s thinking process, and persist conversations as child notes.

[简体中文](../README.md) | [English](README-en.md)

## Features

- **Sidebar chat** with the current PDF / item (title, abstract, selection, and related context)
- **Thinking process** retained after the reply finishes
- **Rich rendering** in the chat panel (Markdown, math, SVG / charts)
- **Chat notes**: one managed “Yangmei · Chat History” note per item, with auto save/load and note-friendly Markdown layout (including embedded diagram images)

## Requirements

- [Zotero 7](https://www.zotero.org/download/)
- A working [Hermes CLI](https://github.com/NousResearch/hermes-agent) on the machine (or set the path in plugin preferences)

## Install

1. Download the latest `.xpi` from [Releases](https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases)
2. In Zotero: Tools → Add-ons → gear icon → Install Add-on From File…, then pick the `.xpi`
3. Restart Zotero if prompted, and confirm the Hermes path in preferences
4. Open a PDF and use the Yangmei sidebar to chat

Latest release:

https://github.com/geshuangyang/zotero-hermes-ai-plugin/releases/latest

## Development

```bash
git clone https://github.com/geshuangyang/zotero-hermes-ai-plugin.git
cd zotero-hermes-ai-plugin
npm install
cp .env.example .env   # set Zotero binary and profile paths
npm start              # dev mode with hot reload
npm run build          # build XPI under .scaffold/build
```

See [CONTRIBUTING.md](../CONTRIBUTING.md) for more.

## License

[AGPL-3.0-or-later](../LICENSE)

## Acknowledgements

Built on [zotero-plugin-template](https://github.com/windingwind/zotero-plugin-template) and [zotero-plugin-scaffold](https://github.com/northword/zotero-plugin-scaffold). Runtime depends on [Hermes](https://github.com/NousResearch/hermes-agent) and other open-source libraries.
