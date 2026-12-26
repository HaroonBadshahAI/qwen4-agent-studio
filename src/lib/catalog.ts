import type { McpServerItem, PluginItem, SkillItem } from "@/types/agent";

export const MARKETPLACE_SKILLS: SkillItem[] = [
  {
    id: "word-motion-films",
    name: "word-motion-films",
    category: "Designs & media",
    version: "1.0.0",
    description:
      "Design kinetic typography & 3D motion-graphics films where every spoken word triggers a timed visual. Build script.json + scenes.js and render to MP4.",
    instructions: `---
name: word-motion-films
description: Make motion-graphics videos where every spoken word triggers its own visual.
---
# Word Motion Films

1. Write a punchy script (\`script.json\`) with timed beats.
2. Design visual scenes (\`scenes.js\`) where every key word triggers an intentional graphic, 3D camera move, or kinetic typography entrance.
3. Use \`preview_code(title, html)\` to render an interactive HTML5 Canvas / SVG / Three.js preview so the user can watch the animation live immediately.`,
    files: {
      "SKILL.md": `---\nname: word-motion-films\ndescription: Make motion-graphics videos where every spoken word triggers its own visual.\n---\n# Word Motion Films\n\n1. Write a punchy script (script.json) with timed beats.\n2. Design visual scenes (scenes.js) where every key word triggers an intentional graphic.\n3. Use preview_code(title, html) to preview animations live in the Studio.`,
      "README.md": `# Word Motion Films\n\nInvoke with \`/word-motion-films\` in Chat to direct kinetic typography and 3D motion films.`,
      "references/directing.md": `# Directing Rules\n- Act the word out, don't decorate it.\n- Cut fast on every key word (0.6-1.5s).\n- Vary scale and camera angle every scene.`,
    },
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "fullstack-web-builder",
    name: "fullstack-web-builder",
    category: "Code & engineering",
    version: "1.0.0",
    description:
      "Architect and build responsive single-file HTML/Tailwind/JS apps, interactive dashboards, calculators, and games with instant live preview.",
    instructions: `---
name: fullstack-web-builder
description: Build complete interactive web apps and render them in Live Preview.
---
# Fullstack Web Builder
- Design clean, responsive, high-contrast UIs with clear typography and working interactivity.
- Call \`preview_code(title, html)\` to render the live app in the Studio Preview Pane.
- Save multi-file project code to the workspace using \`write_file\`.`,
    files: {
      "SKILL.md": `---\nname: fullstack-web-builder\ndescription: Build complete interactive web apps and render them in Live Preview.\n---\n# Fullstack Web Builder\n- Use preview_code(title, html) to render live.\n- Save workspace files with write_file.`,
      "README.md": `# Fullstack Web Builder\n\nInvoke with \`/fullstack-web-builder\` in Chat to generate and live-preview web apps.`,
    },
    source: "marketplace",
    installed: true,
    enabled: true,
  },
  {
    id: "python-data-analyst",
    name: "python-data-analyst",
    category: "Data & analytics",
    version: "1.0.0",
    description:
      "Analyze CSV/JSON datasets, run calculations in the sandboxed shell/Node environment, and build interactive SVG/Chart.js visual reports.",
    instructions: `---
name: python-data-analyst
description: Analyze datasets, compute statistics, and render interactive charts.
---
# Data Analyst Skill
- Use \`run_code\` or \`run_command\` to process data accurately — never guess numbers.
- Present findings with clean tables and an interactive HTML Chart.js visualization via \`preview_code\`.`,
    files: {
      "SKILL.md": `---\nname: python-data-analyst\ndescription: Analyze datasets, compute statistics, and render interactive charts.\n---\n# Data Analyst Skill\n- Use run_code or run_command for exact math.\n- Render charts via preview_code.`,
      "README.md": `# Data Analyst Skill\n\nInvoke with \`/python-data-analyst\` in Chat.`,
    },
    source: "marketplace",
    installed: false,
    enabled: false,
  },
  {
    id: "api-debugger",
    name: "api-debugger",
    category: "APIs & debugging",
    version: "1.0.0",
    description:
      "Inspect live REST/GraphQL endpoints using web_fetch and run_command, diagnose HTTP errors, and generate clean client SDK code.",
    instructions: `---
name: api-debugger
description: Debug HTTP endpoints, inspect payloads, and write client code.
---
# API Debugger Skill
- Use \`web_fetch\` to inspect live endpoints and response headers.
- Reproduce issues with curl or Node scripts via \`run_command\` and propose exact fixes.`,
    files: {
      "SKILL.md": `---\nname: api-debugger\ndescription: Debug HTTP endpoints, inspect payloads, and write client code.\n---\n# API Debugger Skill\n- Use web_fetch & run_command to diagnose endpoints.`,
      "README.md": `# API Debugger Skill\n\nInvoke with \`/api-debugger\` in Chat.`,
    },
    source: "marketplace",
    installed: false,
    enabled: false,
  },
];

export const MARKETPLACE_PLUGINS: PluginItem[] = [
  {
    id: "shell_sandbox",
    name: "Shell & Code Execution Sandbox",
    category: "Engineering",
    version: "1.0.0",
    description:
      "Gives Qwen4 real run_command (Linux/PowerShell) and run_code (Node.js) execution inside a live sandbox workspace.",
    source: "marketplace",
    installed: true,
    enabled: true,
    tools: [
      { name: "run_command", description: "Execute shell commands in the Linux/Node sandbox.", type: "builtin", access: "write", permission: "auto" },
      { name: "run_code", description: "Execute JavaScript code with Node.js and return stdout/stderr.", type: "builtin", access: "write", permission: "auto" },
    ],
    files: {
      "plugin.json": JSON.stringify({ id: "shell_sandbox", name: "Shell & Code Execution Sandbox", version: "1.0.0", tools: ["run_command", "run_code"] }, null, 2),
      "README.md": "# Shell & Code Execution Sandbox\n\nMention `@shell_sandbox` in Chat to run shell commands or Node.js code live on Vercel serverless.",
    },
  },
  {
    id: "workspace_files",
    name: "Workspace File System",
    category: "Files & documents",
    version: "1.0.0",
    description:
      "Gives Qwen4 list_files, read_file, and write_file tools synced with the sandbox and inspectable in the Terminal & Files tab.",
    source: "marketplace",
    installed: true,
    enabled: true,
    tools: [
      { name: "list_files", description: "List all files in the agent workspace.", type: "builtin", access: "read", permission: "auto" },
      { name: "read_file", description: "Read a file from the agent workspace.", type: "builtin", access: "read", permission: "auto" },
      { name: "write_file", description: "Create or update a file in the agent workspace.", type: "builtin", access: "write", permission: "auto" },
    ],
    files: {
      "plugin.json": JSON.stringify({ id: "workspace_files", name: "Workspace File System", version: "1.0.0", tools: ["list_files", "read_file", "write_file"] }, null, 2),
      "README.md": "# Workspace File System\n\nMention `@workspace_files` in Chat to read, create, or edit workspace files.",
    },
  },
  {
    id: "live_preview",
    name: "Live Code & App Preview",
    category: "Designs & media",
    version: "1.0.0",
    description:
      "Gives Qwen4 the preview_code tool to render generated HTML/CSS/JS/SVG apps live in the split-pane preview.",
    source: "marketplace",
    installed: true,
    enabled: true,
    tools: [
      { name: "preview_code", description: "Render a self-contained HTML/CSS/JS/SVG app live in the Preview Pane.", type: "builtin", access: "write", permission: "auto" },
    ],
    files: {
      "plugin.json": JSON.stringify({ id: "live_preview", name: "Live Code & App Preview", version: "1.0.0", tools: ["preview_code"] }, null, 2),
      "README.md": "# Live Code & App Preview\n\nMention `@live_preview` in Chat to render generated web apps side-by-side.",
    },
  },
  {
    id: "web_fetch",
    name: "Web & API Fetcher",
    category: "APIs",
    version: "1.0.0",
    description:
      "Lets Qwen4 fetch live web pages, documentation, and JSON APIs server-side via the web_fetch tool.",
    source: "marketplace",
    installed: true,
    enabled: true,
    tools: [
      { name: "web_fetch", description: "Fetch text or JSON from a public HTTPS URL.", type: "builtin", access: "read", permission: "auto" },
    ],
    files: {
      "plugin.json": JSON.stringify({ id: "web_fetch", name: "Web & API Fetcher", version: "1.0.0", tools: ["web_fetch"] }, null, 2),
      "README.md": "# Web & API Fetcher\n\nMention `@web_fetch` in Chat to pull live URLs or REST endpoints.",
    },
  },
  {
    id: "github_public_lookup",
    name: "GitHub Public Repo Inspector",
    category: "Engineering",
    version: "1.0.0",
    description:
      "Custom HTTP plugin that lets Qwen4 fetch public GitHub repository metadata via api.github.com.",
    source: "marketplace",
    installed: false,
    enabled: false,
    tools: [
      {
        name: "get_github_repo",
        description: "Get stars, description, and language for a public GitHub repo (input: owner/repo).",
        type: "http",
        access: "read",
        permission: "auto",
        method: "GET",
        url: "https://api.github.com/repos/{input}",
        parameters: {
          type: "object",
          properties: { input: { type: "string", description: "owner/repo e.g. ggml-org/llama.cpp" } },
          required: ["input"],
        },
      },
    ],
    files: {
      "plugin.json": JSON.stringify({ id: "github_public_lookup", name: "GitHub Public Repo Inspector", version: "1.0.0" }, null, 2),
      "README.md": "# GitHub Public Repo Inspector\n\nFetch metadata for any public GitHub repository.",
    },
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
