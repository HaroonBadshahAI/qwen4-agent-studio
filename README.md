# Qwen4 Agent Studio

A modular **Next.js (App Router + TypeScript + Tailwind CSS)** interface and local Python agent backend that turns a Kaggle-hosted **Qwen4-35B-A3B** OpenAI-compatible API into a complete interactive AI agent.

## Features
- **Landing Page (`/`)** — Overview, model specs, feature module cards, and 3-step deployment flow.
- **Interactive Agent Studio (`/studio`)** — Modular workspace with:
  - **Skills:** Upload `.zip` skill bundles or create `SKILL.md` skills inline (works with `word-motion-films` and any Agent Skill).
  - **Plugins:** Built-in workspace file/shell tools, Edge TTS neural voice-over generator, MP4 video renderer, live preview tool, plus custom `.json`/HTTP/PowerShell plugin installer.
  - **MCP Servers:** Connects remote Streamable HTTP MCP servers (auto-imports Kaggle MCP from `~/.gemini/config/mcp_config.json`) with live tool discovery.
  - **Live Code & App Preview:** Split-pane sandboxed HTML/CSS/JS/SVG preview with **Preview ↔ Code** toggle, Reload, Download HTML, and Open in New Tab.
  - **Vision & Reasoning Effort:** Image attachments and `off` / `low` / `high` / `xhigh` reasoning controls with collapsible thinking & tool call traces.
  - **Videos:** Inline MP4 player and downloads for rendered films.
- **Flow & Docs (`/docs`)** — System architecture diagram, Kaggle T4 × 2 setup steps, and recommended Qwen4 sampling parameters.

## Quick Start

### 1. Start the Python Agent Backend (port `8765`)
```bash
pip install requests edge-tts
python backend/qwen4_agent_server.py 8765
```

### 2. Start the Next.js Studio UI (port `3000`)
```bash
npm install
npm run dev
```

Open `http://localhost:3000`, launch `/studio`, paste your Kaggle Qwen4 **OpenAI Base URL** (`/v1`) and **API Key**, and click **Test API**.
