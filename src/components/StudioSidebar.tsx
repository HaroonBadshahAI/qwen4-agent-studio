"use client";

import { useRef, useState } from "react";
import {
  KeyRound,
  Sparkles,
  Blocks,
  PlugZap,
  Film,
  Upload,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { FilmItem, McpServerItem, PluginItem, SkillItem } from "@/types/agent";

type TabId = "api" | "skills" | "plugins" | "mcp" | "videos";

interface Props {
  baseUrl: string;
  setBaseUrl: (v: string) => void;
  apiKey: string;
  setApiKey: (v: string) => void;
  model: string;
  setModel: (v: string) => void;
  effort: string;
  setEffort: (v: string) => void;
  maxTokens: number;
  setMaxTokens: (v: number) => void;
  temperature: number;
  setTemperature: (v: number) => void;
  sysPrompt: string;
  setSysPrompt: (v: string) => void;
  agentMode: boolean;
  setAgentMode: (v: boolean) => void;
  skills: SkillItem[];
  enabledSkills: Set<string>;
  toggleSkill: (id: string) => void;
  plugins: PluginItem[];
  enabledPlugins: Set<string>;
  togglePlugin: (id: string) => void;
  mcpServers: McpServerItem[];
  enabledMcp: Set<string>;
  toggleMcp: (name: string) => void;
  films: FilmItem[];
  onRefreshMeta: () => Promise<void>;
  onClearChat: () => void;
}

export function StudioSidebar(p: Props) {
  const [tab, setTab] = useState<TabId>("api");
  const [status, setStatus] = useState<{ text: string; kind: "idle" | "ok" | "err" }>({
    text: "Paste your Kaggle Base URL & API Key, then click Test API.",
    kind: "idle",
  });

  // Skill inline creator
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillBody, setNewSkillBody] = useState("");
  const skillZipRef = useRef<HTMLInputElement>(null);

  // Plugin inline creator
  const [plName, setPlName] = useState("");
  const [plTool, setPlTool] = useState("");
  const [plType, setPlType] = useState<"http" | "command">("http");
  const [plTarget, setPlTarget] = useState("");
  const pluginJsonRef = useRef<HTMLInputElement>(null);

  // MCP creator
  const [mcpName, setMcpName] = useState("");
  const [mcpUrl, setMcpUrl] = useState("");
  const [mcpToken, setMcpToken] = useState("");

  const tabs: { id: TabId; label: string; icon: typeof KeyRound }[] = [
    { id: "api", label: "API", icon: KeyRound },
    { id: "skills", label: "Skills", icon: Sparkles },
    { id: "plugins", label: "Plugins", icon: Blocks },
    { id: "mcp", label: "MCP", icon: PlugZap },
    { id: "videos", label: "Videos", icon: Film },
  ];

  const testApi = async () => {
    const clean = p.baseUrl.trim().replace(/\/+$/, "");
    if (!clean) return setStatus({ text: "Enter your Kaggle Base URL first.", kind: "err" });
    setStatus({ text: "Testing connection...", kind: "idle" });
    try {
      const headers: Record<string, string> = {};
      if (p.apiKey.trim()) headers["Authorization"] = `Bearer ${p.apiKey.trim()}`;
      const r = await fetch(`${clean}/models`, { headers });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      const id = d?.data?.[0]?.id || p.model;
      p.setModel(id);
      setStatus({ text: `Connected to ${id}`, kind: "ok" });
    } catch (e: unknown) {
      setStatus({ text: `Failed: ${(e as Error).message}`, kind: "err" });
    }
  };

  const uploadSkillZip = async (file: File) => {
    const buf = await file.arrayBuffer();
    const res = await fetch("/api/skills/upload", { method: "POST", body: buf }).then((r) => r.json());
    if (res.ok) {
      setStatus({ text: `Installed skill from ${file.name}`, kind: "ok" });
      await p.onRefreshMeta();
    } else {
      setStatus({ text: `Skill error: ${res.error}`, kind: "err" });
    }
  };

  const createSkill = async () => {
    if (!newSkillName.trim()) return;
    const res = await fetch("/api/skills/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newSkillName.trim(),
        description: newSkillBody.slice(0, 120),
        instructions: newSkillBody,
      }),
    }).then((r) => r.json());
    if (res.ok) {
      setNewSkillName("");
      setNewSkillBody("");
      setStatus({ text: `Created skill ${newSkillName}`, kind: "ok" });
      await p.onRefreshMeta();
    }
  };

  const deleteSkill = async (id: string) => {
    await fetch("/api/skills/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await p.onRefreshMeta();
  };

  const uploadPluginJson = async (file: File) => {
    const txt = await file.text();
    const res = await fetch("/api/plugins/upload", { method: "POST", body: txt }).then((r) => r.json());
    if (res.ok) {
      setStatus({ text: `Installed plugin ${file.name}`, kind: "ok" });
      await p.onRefreshMeta();
    }
  };

  const createPlugin = async () => {
    if (!plName.trim() || !plTool.trim() || !plTarget.trim()) return;
    const res = await fetch("/api/plugins/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: plName, tool_name: plTool, type: plType, target: plTarget }),
    }).then((r) => r.json());
    if (res.ok) {
      setPlName("");
      setPlTool("");
      setPlTarget("");
      setStatus({ text: `Added plugin ${plName}`, kind: "ok" });
      await p.onRefreshMeta();
    }
  };

  const deletePlugin = async (id: string) => {
    await fetch("/api/plugins/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    await p.onRefreshMeta();
  };

  const addMcp = async () => {
    if (!mcpName.trim() || !mcpUrl.trim()) return;
    setStatus({ text: `Connecting ${mcpName}...`, kind: "idle" });
    const res = await fetch("/api/mcp/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: mcpName, url: mcpUrl, token: mcpToken }),
    }).then((r) => r.json());
    if (res.ok) {
      setMcpName("");
      setMcpUrl("");
      setMcpToken("");
      setStatus({ text: `Connected MCP (${res.discovery?.count ?? 0} tools)`, kind: "ok" });
      await p.onRefreshMeta();
    }
  };

  const syncMcp = async (name: string) => {
    setStatus({ text: `Syncing ${name} tools...`, kind: "idle" });
    const d = await fetch("/api/mcp/discover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    }).then((r) => r.json());
    setStatus({
      text: d.ok ? `${name}: ${d.count} tools synced` : `Error: ${d.error}`,
      kind: d.ok ? "ok" : "err",
    });
    await p.onRefreshMeta();
  };

  const deleteMcp = async (name: string) => {
    await fetch("/api/mcp/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    await p.onRefreshMeta();
  };

  const inputCls =
    "w-full rounded-lg border border-white/10 bg-[#0a0d14] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-400/60 focus:outline-none";

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-r border-white/10 bg-[#0f1420] md:w-[340px]">
      {/* Tab Strip */}
      <div className="grid grid-cols-5 gap-1 border-b border-white/10 p-2">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-col items-center gap-1 rounded-lg py-2 text-xs font-medium transition ${
              tab === id
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Status Banner */}
      <div className="border-b border-white/10 px-3 py-2">
        <div
          className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
            status.kind === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : status.kind === "err"
              ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
              : "border-white/10 bg-[#0a0d14] text-slate-400"
          }`}
        >
          {status.kind === "ok" ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : status.kind === "err" ? (
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          ) : null}
          <span className="truncate">{status.text}</span>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {tab === "api" && (
          <>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Kaggle OpenAI Base URL</label>
              <input
                className={inputCls}
                value={p.baseUrl}
                onChange={(e) => p.setBaseUrl(e.target.value)}
                placeholder="https://xxxx.trycloudflare.com/v1"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">API Key</label>
              <input
                type="password"
                className={inputCls}
                value={p.apiKey}
                onChange={(e) => p.setApiKey(e.target.value)}
                placeholder="sk-qwen4-..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Model ID</label>
              <input
                className={inputCls}
                value={p.model}
                onChange={(e) => p.setModel(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={testApi}
                className="flex-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Test API
              </button>
              <button
                onClick={p.onClearChat}
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
              >
                Clear Chat
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#0a0d14] p-2.5 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={p.agentMode}
                onChange={(e) => p.setAgentMode(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
              <span>Interactive Agent Mode (Skills + Plugins + MCP)</span>
            </label>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Reasoning Effort</label>
              <select
                className={inputCls}
                value={p.effort}
                onChange={(e) => {
                  p.setEffort(e.target.value);
                  p.setTemperature(e.target.value === "off" ? 0.7 : 1.0);
                }}
              >
                <option value="off">off — Fastest direct answer</option>
                <option value="low">low — Balanced reasoning</option>
                <option value="high">high — Deep reasoning</option>
                <option value="xhigh">xhigh — Max reasoning</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Max Tokens</label>
                <input
                  type="number"
                  className={inputCls}
                  value={p.maxTokens}
                  onChange={(e) => p.setMaxTokens(Number(e.target.value))}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Temperature</label>
                <input
                  type="number"
                  step="0.05"
                  className={inputCls}
                  value={p.temperature}
                  onChange={(e) => p.setTemperature(Number(e.target.value))}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">System Prompt (optional)</label>
              <textarea
                rows={3}
                className={inputCls}
                value={p.sysPrompt}
                onChange={(e) => p.setSysPrompt(e.target.value)}
                placeholder="Custom instructions for Qwen4..."
              />
            </div>
          </>
        )}

        {tab === "skills" && (
          <>
            <div className="space-y-2">
              {p.skills.map((s) => (
                <div
                  key={s.id}
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#0a0d14] p-2.5"
                >
                  <input
                    type="checkbox"
                    checked={p.enabledSkills.has(s.id)}
                    onChange={() => p.toggleSkill(s.id)}
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white">{s.name}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs text-slate-400">
                      {s.description || s.rel}
                    </div>
                  </div>
                  <button
                    onClick={() => deleteSkill(s.id)}
                    className="rounded p-1 text-rose-300 hover:bg-rose-500/15"
                    title="Delete skill"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <input
              ref={skillZipRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadSkillZip(e.target.files[0])}
            />
            <button
              onClick={() => skillZipRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Upload className="h-3.5 w-3.5" /> Install Skill (.zip)
            </button>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0a0d14] p-3">
              <div className="text-xs font-semibold text-slate-200">Create Inline Skill</div>
              <input
                className={inputCls}
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                placeholder="Skill name (e.g. code-reviewer)"
              />
              <textarea
                rows={3}
                className={inputCls}
                value={newSkillBody}
                onChange={(e) => setNewSkillBody(e.target.value)}
                placeholder="Instructions for SKILL.md..."
              />
              <button
                onClick={createSkill}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" /> Save New Skill
              </button>
            </div>
          </>
        )}

        {tab === "plugins" && (
          <>
            <div className="space-y-2">
              {p.plugins.map((pl) => (
                <div
                  key={pl.id}
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-[#0a0d14] p-2.5"
                >
                  <input
                    type="checkbox"
                    checked={p.enabledPlugins.has(pl.id)}
                    onChange={() => p.togglePlugin(pl.id)}
                    className="mt-0.5 h-4 w-4 accent-emerald-500"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white">{pl.name}</div>
                    <div className="mt-0.5 text-xs text-slate-400">{pl.description}</div>
                  </div>
                  {pl.custom_file && (
                    <button
                      onClick={() => deletePlugin(pl.id)}
                      className="rounded p-1 text-rose-300 hover:bg-rose-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <input
              ref={pluginJsonRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadPluginJson(e.target.files[0])}
            />
            <button
              onClick={() => pluginJsonRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Upload className="h-3.5 w-3.5" /> Install Plugin (.json)
            </button>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0a0d14] p-3">
              <div className="text-xs font-semibold text-slate-200">Create Custom Tool Plugin</div>
              <input
                className={inputCls}
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                placeholder="Plugin name"
              />
              <input
                className={inputCls}
                value={plTool}
                onChange={(e) => setPlTool(e.target.value)}
                placeholder="Tool function name"
              />
              <select
                className={inputCls}
                value={plType}
                onChange={(e) => setPlType(e.target.value as "http" | "command")}
              >
                <option value="http">HTTP Endpoint (GET/POST)</option>
                <option value="command">PowerShell Command</option>
              </select>
              <input
                className={inputCls}
                value={plTarget}
                onChange={(e) => setPlTarget(e.target.value)}
                placeholder="URL or Command (use {input})"
              />
              <button
                onClick={createPlugin}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" /> Add Plugin
              </button>
            </div>
          </>
        )}

        {tab === "mcp" && (
          <>
            <div className="space-y-2">
              {p.mcpServers.map((m) => (
                <div
                  key={m.name}
                  className="rounded-xl border border-white/10 bg-[#0a0d14] p-2.5 space-y-2"
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={p.enabledMcp.has(m.name)}
                      onChange={() => p.toggleMcp(m.name)}
                      className="mt-0.5 h-4 w-4 accent-emerald-500"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white">{m.name}</div>
                      <div className="truncate text-xs text-slate-400">{m.url}</div>
                      <div className="mt-0.5 text-xs text-emerald-400">
                        {m.cached_tools} tools synced
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => syncMcp(m.name)}
                      className="flex flex-1 items-center justify-center gap-1 rounded-md border border-white/10 bg-white/5 py-1 text-xs text-slate-200 hover:bg-white/10"
                    >
                      <RefreshCw className="h-3 w-3" /> Sync Tools
                    </button>
                    <button
                      onClick={() => deleteMcp(m.name)}
                      className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-[#0a0d14] p-3">
              <div className="text-xs font-semibold text-slate-200">Connect Remote MCP Server</div>
              <input
                className={inputCls}
                value={mcpName}
                onChange={(e) => setMcpName(e.target.value)}
                placeholder="Server name (e.g. kaggle)"
              />
              <input
                className={inputCls}
                value={mcpUrl}
                onChange={(e) => setMcpUrl(e.target.value)}
                placeholder="https://www.kaggle.com/mcp"
              />
              <input
                type="password"
                className={inputCls}
                value={mcpToken}
                onChange={(e) => setMcpToken(e.target.value)}
                placeholder="Bearer token (optional)"
              />
              <button
                onClick={addMcp}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Plus className="h-3.5 w-3.5" /> Connect MCP
              </button>
            </div>
          </>
        )}

        {tab === "videos" && (
          <div className="space-y-3">
            <button
              onClick={p.onRefreshMeta}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh Rendered MP4s
            </button>
            {p.films.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#0a0d14] p-4 text-center text-xs text-slate-400">
                No MP4 videos rendered yet.
              </div>
            ) : (
              p.films.map((f) => (
                <div
                  key={f.name}
                  className="space-y-2 rounded-xl border border-white/10 bg-[#0a0d14] p-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{f.name}</span>
                    <a
                      href={f.url}
                      download
                      className="text-sky-400 hover:underline"
                    >
                      Download ({f.size_mb} MB)
                    </a>
                  </div>
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={f.url}
                    className="w-full rounded-lg bg-black"
                  />
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
