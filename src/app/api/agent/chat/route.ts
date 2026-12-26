import { NextRequest, NextResponse } from "next/server";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

export const runtime = "nodejs";
export const maxDuration = 60;

const execAsync = promisify(exec);
const SANDBOX_ROOT = path.join(os.tmpdir(), "qwen4-studio-sandbox");

interface SkillPayload {
  id: string;
  name: string;
  description: string;
  instructions: string;
  files?: Record<string, string>;
}

interface CustomToolDef {
  name: string;
  description: string;
  type: "http" | "command";
  url?: string;
  method?: string;
  command?: string;
  parameters?: Record<string, unknown>;
}

interface PluginPayload {
  id: string;
  name: string;
  description: string;
  tools?: CustomToolDef[];
}

interface McpPayload {
  name: string;
  url: string;
  token?: string;
  tools?: Array<{ name: string; description?: string; inputSchema?: Record<string, unknown> }>;
}

async function syncWorkspaceToSandbox(vfiles: Record<string, string>) {
  await fs.mkdir(SANDBOX_ROOT, { recursive: true });
  for (const [rel, content] of Object.entries(vfiles)) {
    const safeRel = rel.replace(/^[/\\]+/, "").replace(/\.\./g, "");
    if (!safeRel) continue;
    const full = path.join(SANDBOX_ROOT, safeRel);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, content, "utf8");
  }
}

async function runShell(command: string) {
  await fs.mkdir(SANDBOX_ROOT, { recursive: true });
  const isWin = process.platform === "win32";
  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: SANDBOX_ROOT,
      shell: isWin ? "powershell.exe" : "/bin/sh",
      timeout: 20000,
      maxBuffer: 1024 * 1024,
    });
    return `Exit 0:\n${(stdout + (stderr ? "\nSTDERR:\n" + stderr : "")).slice(0, 8000)}`;
  } catch (err: unknown) {
    const e = err as { code?: number; stdout?: string; stderr?: string; message?: string };
    return `Exit ${e.code ?? 1}:\n${((e.stdout || "") + "\n" + (e.stderr || e.message || "")).slice(0, 8000)}`;
  }
}

async function callMcpTool(srv: McpPayload, toolName: string, args: Record<string, unknown>) {
  const hdrs: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (srv.token) hdrs.Authorization = `Bearer ${srv.token}`;
  const res = await fetch(srv.url, {
    method: "POST",
    headers: hdrs,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Math.floor(Math.random() * 1_000_000),
      method: "tools/call",
      params: { name: toolName, arguments: args },
    }),
  });
  const text = await res.text();
  if (!res.ok) return `MCP HTTP ${res.status}: ${text.slice(0, 600)}`;
  const trimmed = text.trim();
  if (trimmed.startsWith("event:") || trimmed.includes("\ndata:")) {
    for (const line of trimmed.split("\n")) {
      if (line.startsWith("data:")) {
        return JSON.stringify(JSON.parse(line.slice(5).trim())?.result ?? {}, null, 2).slice(0, 8000);
      }
    }
  }
  return text.slice(0, 8000);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      base_url,
      api_key = "",
      model = "Qwen4-35B-A3B",
      messages = [],
      reasoning_effort = "low",
      max_tokens = 2048,
      temperature = 0.7,
      agent_mode = true,
      skills = [] as SkillPayload[],
      plugins = [] as PluginPayload[],
      mcp_servers = [] as McpPayload[],
      workspace_files = {} as Record<string, string>,
    } = body;

    if (!base_url) {
      return NextResponse.json({ ok: false, error: "Missing Kaggle OpenAI Base URL" }, { status: 400 });
    }

    const vfiles: Record<string, string> = { ...workspace_files };
    await syncWorkspaceToSandbox(vfiles);

    const enabledPluginIds = new Set(plugins.map((p: PluginPayload) => p.id));
    const openaiTools: Array<Record<string, unknown>> = [];

    if (agent_mode) {
      if (enabledPluginIds.has("shell_sandbox")) {
        openaiTools.push(
          {
            type: "function",
            function: {
              name: "run_command",
              description: "Execute a shell command in the Linux/Node sandbox workspace and return stdout/stderr.",
              parameters: {
                type: "object",
                properties: { command: { type: "string", description: "Shell command to execute" } },
                required: ["command"],
              },
            },
          },
          {
            type: "function",
            function: {
              name: "run_code",
              description: "Execute JavaScript (Node.js) code in the sandbox and return stdout/stderr.",
              parameters: {
                type: "object",
                properties: {
                  code: { type: "string", description: "JavaScript code to run with Node.js" },
                },
                required: ["code"],
              },
            },
          }
        );
      }

      if (enabledPluginIds.has("workspace_files")) {
        openaiTools.push(
          {
            type: "function",
            function: {
              name: "list_files",
              description: "List all files in the agent workspace.",
              parameters: { type: "object", properties: {} },
            },
          },
          {
            type: "function",
            function: {
              name: "read_file",
              description: "Read a file from the agent workspace.",
              parameters: {
                type: "object",
                properties: { path: { type: "string" } },
                required: ["path"],
              },
            },
          },
          {
            type: "function",
            function: {
              name: "write_file",
              description: "Create or update a file in the agent workspace.",
              parameters: {
                type: "object",
                properties: {
                  path: { type: "string" },
                  content: { type: "string" },
                },
                required: ["path", "content"],
              },
            },
          }
        );
      }

      if (enabledPluginIds.has("live_preview")) {
        openaiTools.push({
          type: "function",
          function: {
            name: "preview_code",
            description: "Render a self-contained HTML/CSS/JS/SVG app live in the Studio Preview Pane.",
            parameters: {
              type: "object",
              properties: {
                title: { type: "string" },
                html: { type: "string" },
              },
              required: ["html"],
            },
          },
        });
      }

      if (enabledPluginIds.has("web_fetch")) {
        openaiTools.push({
          type: "function",
          function: {
            name: "web_fetch",
            description: "Fetch text or JSON from a public HTTPS URL.",
            parameters: {
              type: "object",
              properties: { url: { type: "string" } },
              required: ["url"],
            },
          },
        });
      }

      if (skills.length > 0) {
        openaiTools.push({
          type: "function",
          function: {
            name: "read_skill",
            description: "Read the full SKILL.md instructions or a bundled reference file from an installed skill.",
            parameters: {
              type: "object",
              properties: {
                skill_name: { type: "string" },
                file: { type: "string", description: "Optional file inside skill (default SKILL.md)" },
              },
              required: ["skill_name"],
            },
          },
        });
      }

      // Custom plugin tools
      for (const pl of plugins as PluginPayload[]) {
        for (const t of pl.tools || []) {
          openaiTools.push({
            type: "function",
            function: {
              name: `plugin__${pl.id}__${t.name}`,
              description: `[Plugin:${pl.name}] ${t.description || ""}`,
              parameters: t.parameters || {
                type: "object",
                properties: { input: { type: "string" } },
              },
            },
          });
        }
      }

      // Remote MCP tools
      for (const srv of mcp_servers as McpPayload[]) {
        for (const mt of (srv.tools || []).slice(0, 16)) {
          openaiTools.push({
            type: "function",
            function: {
              name: `mcp__${srv.name}__${mt.name}`,
              description: `[MCP:${srv.name}] ${(mt.description || "").slice(0, 200)}`,
              parameters: mt.inputSchema || { type: "object", properties: {} },
            },
          });
        }
      }
    }

    // Inject active skills into system prompt
    const convo = [...messages];
    if (agent_mode && skills.length > 0) {
      const skillBlock =
        "You are Qwen4 Interactive Agent with real shell/code execution, workspace files, live preview, plugins, MCP tools, and installed skills.\n" +
        "Installed & Enabled Skills (call read_skill(skill_name) before using a skill):\n" +
        (skills as SkillPayload[]).map((s) => `- ${s.name}: ${s.description}`).join("\n");
      if (convo[0]?.role === "system") {
        convo[0] = { role: "system", content: `${skillBlock}\n\n${convo[0].content}` };
      } else {
        convo.unshift({ role: "system", content: skillBlock });
      }
    }

    const cleanBase = String(base_url).replace(/\/+$/, "");
    const hdrs: Record<string, string> = { "Content-Type": "application/json" };
    if (api_key) hdrs.Authorization = `Bearer ${api_key}`;

    const isThinking = reasoning_effort !== "off" && reasoning_effort !== "none";
    const normEffort = reasoning_effort === "off" ? "none" : reasoning_effort;

    const steps: Array<{ tool: string; args: Record<string, unknown>; result: string }> = [];
    let latestPreview: { title: string; html: string } | null = null;
    let finalMsg: { content?: string; reasoning_content?: string; reasoning?: string } = {};
    const t0 = Date.now();

    for (let iter = 0; iter < 8; iter++) {
      const llmPayload: Record<string, unknown> = {
        model,
        messages: convo,
        max_tokens: Math.max(Number(max_tokens) || 8192, 4096),
        temperature,
        top_p: isThinking ? 0.95 : 0.8,
        top_k: 20,
        presence_penalty: isThinking ? 0.0 : 1.5,
        reasoning_effort: normEffort,
        stream: false,
      };
      if (openaiTools.length > 0) {
        llmPayload.tools = openaiTools;
        llmPayload.tool_choice = "auto";
      }

      let resp = await fetch(`${cleanBase}/chat/completions`, {
        method: "POST",
        headers: hdrs,
        body: JSON.stringify(llmPayload),
      });
      if (!resp.ok) {
        const errTxt = await resp.text();
        // If llama-server truncated a large JSON tool call (e.g. big HTML inside preview_code),
        // retry cleanly without tools so Qwen4 outputs a fenced ```html block (which Studio auto-previews!)
        if (resp.status === 500 && errTxt.includes("Failed to parse tool call arguments")) {
          const fallbackPayload = { ...llmPayload };
          delete fallbackPayload.tools;
          delete fallbackPayload.tool_choice;
          resp = await fetch(`${cleanBase}/chat/completions`, {
            method: "POST",
            headers: hdrs,
            body: JSON.stringify(fallbackPayload),
          });
          if (!resp.ok) {
            return NextResponse.json(
              { ok: false, error: `LLM HTTP ${resp.status}: ${(await resp.text()).slice(0, 400)}`, steps },
              { status: 502 }
            );
          }
        } else {
          return NextResponse.json(
            { ok: false, error: `LLM HTTP ${resp.status}: ${errTxt.slice(0, 400)}`, steps },
            { status: 502 }
          );
        }
      }

      const data = await resp.json();
      const msg = data?.choices?.[0]?.message || {};
      finalMsg = msg;
      const toolCalls = msg.tool_calls || [];
      if (!toolCalls.length) break;

      convo.push(msg);

      for (const tc of toolCalls) {
        const fn: string = tc.function?.name || "";
        let args: Record<string, unknown> = {};
        try {
          args = typeof tc.function?.arguments === "string"
            ? JSON.parse(tc.function.arguments || "{}")
            : tc.function?.arguments || {};
        } catch {
          args = {};
        }

        let result = "";
        try {
          if (fn === "run_command") {
            result = await runShell(String(args.command || ""));
          } else if (fn === "run_code") {
            const tmpFile = path.join(SANDBOX_ROOT, "_run.mjs");
            await fs.mkdir(SANDBOX_ROOT, { recursive: true });
            await fs.writeFile(tmpFile, String(args.code || ""), "utf8");
            result = await runShell(`node "${tmpFile}"`);
          } else if (fn === "list_files") {
            const keys = Object.keys(vfiles).sort();
            result = keys.length ? keys.join("\n") : "(workspace is empty)";
          } else if (fn === "read_file") {
            const k = String(args.path || "").replace(/^[/\\]+/, "");
            result = vfiles[k] !== undefined ? vfiles[k].slice(0, 12000) : `File not found: ${k}`;
          } else if (fn === "write_file") {
            const k = String(args.path || "").replace(/^[/\\]+/, "");
            const c = String(args.content || "");
            vfiles[k] = c;
            await syncWorkspaceToSandbox({ [k]: c });
            result = `Wrote ${c.length} bytes to ${k}`;
          } else if (fn === "preview_code") {
            latestPreview = {
              title: String(args.title || "Live Preview"),
              html: String(args.html || ""),
            };
            result = JSON.stringify({ ok: true, preview_opened: true, title: latestPreview.title });
          } else if (fn === "web_fetch") {
            const r = await fetch(String(args.url || ""));
            result = `HTTP ${r.status}:\n${(await r.text()).slice(0, 8000)}`;
          } else if (fn === "read_skill") {
            const sname = String(args.skill_name || "").toLowerCase();
            const fsub = String(args.file || "SKILL.md");
            const sk = (skills as SkillPayload[]).find(
              (x) => x.id.toLowerCase() === sname || x.name.toLowerCase() === sname
            );
            if (!sk) result = `Skill not found: ${args.skill_name}`;
            else if (fsub === "SKILL.md" || !sk.files?.[fsub]) result = sk.instructions.slice(0, 12000);
            else result = sk.files[fsub].slice(0, 12000);
          } else if (fn.startsWith("plugin__")) {
            const [, pid, tname] = fn.split("__");
            const pl = (plugins as PluginPayload[]).find((x) => x.id === pid);
            const td = pl?.tools?.find((x) => x.name === tname);
            if (!td) {
              result = `Plugin tool not found: ${fn}`;
            } else if (td.type === "http" && td.url) {
              const finalUrl = td.url.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(String(args[k] ?? "")));
              const method = (td.method || "GET").toUpperCase();
              const r = await fetch(finalUrl, {
                method,
                headers: method !== "GET" ? { "Content-Type": "application/json" } : undefined,
                body: method !== "GET" ? JSON.stringify(args) : undefined,
              });
              result = `HTTP ${r.status}:\n${(await r.text()).slice(0, 6000)}`;
            } else if (td.type === "command" && td.command) {
              const cmd = td.command.replace(/\{(\w+)\}/g, (_, k) => String(args[k] ?? ""));
              result = await runShell(cmd);
            }
          } else if (fn.startsWith("mcp__")) {
            const [, srvName, mtName] = fn.split("__");
            const srv = (mcp_servers as McpPayload[]).find((x) => x.name === srvName);
            result = srv ? await callMcpTool(srv, mtName, args) : `MCP server not found: ${srvName}`;
          } else {
            result = `Unknown tool: ${fn}`;
          }
        } catch (toolErr: unknown) {
          result = `Tool error (${fn}): ${(toolErr as Error).message}`;
        }

        steps.push({ tool: fn, args, result: result.slice(0, 3000) });
        convo.push({
          role: "tool",
          tool_call_id: tc.id,
          name: fn,
          content: result,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      content: finalMsg.content || "",
      reasoning: finalMsg.reasoning_content || finalMsg.reasoning || "",
      steps,
      preview: latestPreview,
      workspace_files: vfiles,
      elapsed_sec: Number(((Date.now() - t0) / 1000).toFixed(2)),
    });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
