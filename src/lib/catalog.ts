import type { McpServerItem, PluginItem, SkillItem } from "@/types/agent";

export const MARKETPLACE_SKILLS: SkillItem[] = [
  {
    id: "word-motion-films",
    name: "word-motion-films",
    description:
      "Design kinetic typography & 3D motion-graphics films where every spoken word triggers a timed visual. Build script.json + scenes.js and render to MP4.",
    instructions: `---
name: word-motion-films
description: Make motion-graphics videos where every spoken word triggers its own visual.
---
# Word Motion Films
1. Write a punchy script (script.json) with timed beats.
2. Design visual scenes (scenes.js) where every key word triggers an intentional graphic, 3D camera move, or kinetic typography entrance.
3. For quick live preview in the browser, you can also generate an interactive HTML5 Canvas / SVG / Three.js preview via preview_code so the user can watch the animation live immediately.`,
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "fullstack-web-builder",
    name: "fullstack-web-builder",
    description:
      "Architect and build responsive single-file HTML/Tailwind/JS apps, interactive dashboards, calculators, and games with instant live preview.",
    instructions: `---
name: fullstack-web-builder
description: Build complete interactive web apps and render them in Live Preview.
---
# Fullstack Web Builder
- Always design clean, responsive, high-contrast UIs with clear typography and working interactivity.
- Use preview_code(title, html) to immediately render the live app in the Studio Preview Pane.
- Save key project files to the workspace with write_file when building multi-file projects.`,
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "python-data-analyst",
    name: "python-data-analyst",
    description:
      "Analyze CSV/JSON datasets, run calculations in the sandboxed shell/Node environment, and build interactive SVG/Chart.js visual reports.",
    instructions: `---
name: python-data-analyst
description: Analyze datasets, compute statistics, and render interactive charts.
---
# Data Analyst Skill
- Use run_code or run_command to process data accurately — never guess numbers.
- Present findings with clean tables and an interactive HTML Chart.js visualization via preview_code.`,
    source: "marketplace",
    installed: false,
    enabled: false,
  },
  {
    id: "api-debugger",
    name: "api-debugger",
    description:
      "Inspect live REST/GraphQL endpoints using web_fetch and run_command, diagnose HTTP errors, and generate clean client SDK code.",
    instructions: `---
name: api-debugger
description: Debug HTTP endpoints, inspect payloads, and write client code.
---
# API Debugger Skill
- Use web_fetch to inspect live endpoints and response headers.
- Reproduce issues with curl or Node scripts via run_command and propose exact fixes.`,
    source: "marketplace",
    installed: false,
    enabled: false,
  },
];

export const MARKETPLACE_PLUGINS: PluginItem[] = [
  {
    id: "shell_sandbox",
    name: "Shell & Code Execution Sandbox",
    description:
      "Gives Qwen4 real run_command (Linux/PowerShell) and run_code (Node.js) execution inside a live sandbox workspace.",
    version: "1.0.0",
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "workspace_files",
    name: "Workspace File System",
    description:
      "Gives Qwen4 list_files, read_file, and write_file tools synced with the sandbox and inspectable in the Workspace tab.",
    version: "1.0.0",
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "live_preview",
    name: "Live Code & App Preview",
    description:
      "Gives Qwen4 the preview_code tool to render generated HTML/CSS/JS/SVG apps live in the split-pane preview.",
    version: "1.0.0",
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "web_fetch",
    name: "Web & API Fetcher",
    description:
      "Lets Qwen4 fetch live web pages, documentation, and JSON APIs server-side via the web_fetch tool.",
    version: "1.0.0",
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "github_public_lookup",
    name: "GitHub Public Repo Inspector",
    description:
      "Custom HTTP plugin that lets Qwen4 fetch public GitHub repository metadata via api.github.com.",
    version: "1.0.0",
    source: "marketplace",
    installed: false,
    enabled: false,
    tools: [
      {
        name: "get_github_repo",
        description: "Get stars, description, and language for a public GitHub repo (input: owner/repo).",
        type: "http",
        method: "GET",
        url: "https://api.github.com/repos/{input}",
        parameters: {
          type: "object",
          properties: { input: { type: "string", description: "owner/repo e.g. ggml-org/llama.cpp" } },
          required: ["input"],
        },
      },
    ],
  },
];

export const MARKETPLACE_MCP: McpServerItem[] = [
  {
    id: "kaggle",
    name: "kaggle",
    description: "Official Kaggle remote MCP server — notebooks, datasets, competitions, models, and GPU quota.",
    url: "https://www.kaggle.com/mcp",
    token: "",
    source: "marketplace",
    installed: true,
    enabled: false,
    tools: [],
  },
  {
    id: "huggingface",
    name: "huggingface",
    description: "Official Hugging Face remote MCP server — search models, datasets, Spaces, and papers.",
    url: "https://huggingface.co/mcp",
    token: "",
    source: "marketplace",
    installed: false,
    enabled: false,
    tools: [],
  },
  {
    id: "context7",
    name: "context7",
    description: "Up-to-date library and framework documentation MCP server for coding agents.",
    url: "https://mcp.context7.com/mcp",
    token: "",
    source: "marketplace",
    installed: false,
    enabled: false,
    tools: [],
  },
];
