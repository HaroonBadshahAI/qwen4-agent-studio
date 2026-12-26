"use client";

import { useRef, useState } from "react";
import {
  Blocks,
  Eye,
  FileCode2,
  FolderUp,
  KeyRound,
  MessageSquare,
  PlugZap,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Terminal,
  Trash2,
  Upload,
} from "lucide-react";
import { ItemDetailView } from "@/components/ItemDetailView";
import {
  extractFolderTextFiles,
  extractZipTextFiles,
  importPluginFromFiles,
  importSkillFromFiles,
} from "@/lib/zipImport";
import type { McpServerItem, PluginItem, SkillItem, ToastItem, ToolPermission } from "@/types/agent";

export type StudioView = "chat" | "skills" | "plugins" | "mcp" | "terminal" | "api";

interface Props {
  view: StudioView;
  // API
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
  onConnectionStatus: (ok: boolean) => void;
  // Skills
  skills: SkillItem[];
  setSkills: React.Dispatch<React.SetStateAction<SkillItem[]>>;
  // Plugins
  plugins: PluginItem[];
  setPlugins: React.Dispatch<React.SetStateAction<PluginItem[]>>;
  // MCP
  mcpServers: McpServerItem[];
  setMcpServers: React.Dispatch<React.SetStateAction<McpServerItem[]>>;
  // Workspace files
  workspaceFiles: Record<string, string>;
  setWorkspaceFiles: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onTryInChat: (prefix: string) => void;
  onToast: (t: Omit<ToastItem, "id">) => void;
}

export function ModulesManager(p: Props) {
  const [search, setSearch] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; kind: "ok" | "err" | "idle" }>({
    text: "",
    kind: "idle",
  });

  const notify = (title: string, detail?: string, kind: "success" | "error" | "info" = "success") => {
    setNotice({ text: detail ? `${title}: ${detail}` : title, kind: kind === "error" ? "err" : kind === "success" ? "ok" : "idle" });
    p.onToast({ title, detail, kind });
  };

  // Skill upload / create refs
  const skillZipRef = useRef<HTMLInputElement>(null);
  const skillFolderRef = useRef<HTMLInputElement>(null);
  const [newSkillName, setNewSkillName] = useState("");
  const [newSkillBody, setNewSkillBody] = useState("");

  // Plugin upload / create refs
  const pluginZipRef = useRef<HTMLInputElement>(null);
  const pluginFolderRef = useRef<HTMLInputElement>(null);
  const pluginJsonRef = useRef<HTMLInputElement>(null);
  const [plName, setPlName] = useState("");
  const [plTool, setPlTool] = useState("");
  const [plType, setPlType] = useState<"http" | "command">("http");
  const [plTarget, setPlTarget] = useState("");

  // MCP add
  const [mcpName, setMcpName] = useState("");
  const [mcpUrl, setMcpUrl] = useState("");
  const [mcpToken, setMcpToken] = useState("");
  const [syncingMcp, setSyncingMcp] = useState<string | null>(null);

  // Sandbox Terminal
  const [cmdInput, setCmdInput] = useState("node -v && ls -la");
  const [cmdOutput, setCmdOutput] = useState("");
  const [runningCmd, setRunningCmd] = useState(false);
  const [activeFile, setActiveFile] = useState<string | null>(null);

  const inputCls =
    "w-full rounded-lg border border-white/10 bg-[#0a0d14] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none";

  // --- API Test ---
  const testApi = async () => {
    const clean = p.baseUrl.trim().replace(/\/+$/, "");
    if (!clean) return setNotice({ text: "Enter your Kaggle OpenAI Base URL first.", kind: "err" });
    setNotice({ text: "Testing connection...", kind: "idle" });
    try {
      const headers: Record<string, string> = {};
      if (p.apiKey.trim()) headers.Authorization = `Bearer ${p.apiKey.trim()}`;
      const r = await fetch(`${clean}/models`, { headers });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      const id = d?.data?.[0]?.id || p.model;
      p.setModel(id);
      p.onConnectionStatus(true);
      notify("API Connected", `Model: ${id}`, "success");
    } catch (e: unknown) {
      p.onConnectionStatus(false);
      notify("API Connection Failed", (e as Error).message, "error");
    }
  };

  // --- Skills Handlers ---
  const mergeSkills = (incoming: SkillItem[]) => {
    p.setSkills((prev) => {
      const map = new Map(prev.map((s) => [s.id, s]));
      incoming.forEach((s) => map.set(s.id, s));
      return Array.from(map.values());
    });
  };

  const handleSkillZip = async (file: File) => {
    try {
      const files = await extractZipTextFiles(file);
      const imported = await importSkillFromFiles(files, file.name.replace(/\.zip$/i, ""), "zip");
      mergeSkills(imported);
      notify("Skill Installed (.zip)", imported.map((s) => `/${s.name}`).join(", "), "success");
    } catch (e: unknown) {
      notify("Skill Zip Failed", (e as Error).message, "error");
    }
  };

  const handleSkillFolder = async (fileList: FileList) => {
    try {
      const files = await extractFolderTextFiles(fileList);
      const rootName = Object.keys(files)[0]?.split("/")[0] || "imported-skill";
      const imported = await importSkillFromFiles(files, rootName, "folder");
      mergeSkills(imported);
      notify("Skill Installed (Folder)", imported.map((s) => `/${s.name}`).join(", "), "success");
    } catch (e: unknown) {
      notify("Skill Folder Failed", (e as Error).message, "error");
    }
  };

  const createInlineSkill = () => {
    if (!newSkillName.trim()) return;
    const id = newSkillName.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
    const body = newSkillBody.trim() || `# ${newSkillName}\nFollow these instructions carefully.`;
    const fullMd = `---\nname: ${newSkillName.trim()}\n---\n\n${body}`;
    mergeSkills([
      {
        id,
        name: newSkillName.trim(),
        description: body.replace(/^#.*$/gm, "").trim().slice(0, 180) || "Custom skill",
        instructions: fullMd,
        files: { "SKILL.md": fullMd },
        source: "custom",
        installed: true,
        enabled: true,
      },
    ]);
    notify("Skill Created", `/${newSkillName.trim()} is ready in chat`, "success");
    setNewSkillName("");
    setNewSkillBody("");
  };

  // --- Plugins Handlers (.zip, folder, .json, inline) ---
  const applyPluginBundle = (bundle: Awaited<ReturnType<typeof importPluginFromFiles>>) => {
    p.setPlugins((prev) => {
      const map = new Map(prev.map((x) => [x.id, x]));
      map.set(bundle.plugin.id, bundle.plugin);
      return Array.from(map.values());
    });
    if (bundle.skills.length) mergeSkills(bundle.skills);
    if (bundle.mcpServers.length) {
      p.setMcpServers((prev) => {
        const map = new Map(prev.map((x) => [x.id, x]));
        bundle.mcpServers.forEach((m) => map.set(m.id, m));
        return Array.from(map.values());
      });
    }
    notify(
      `Plugin Installed: ${bundle.plugin.name}`,
      `${bundle.skills.length} skills · ${bundle.plugin.tools?.length || 0} tools · ${bundle.mcpServers.length} MCP`,
      "success"
    );
  };

  const handlePluginZip = async (file: File) => {
    try {
      const files = await extractZipTextFiles(file);
      const bundle = await importPluginFromFiles(files, file.name, "zip");
      applyPluginBundle(bundle);
    } catch (e: unknown) {
      setNotice({ text: `Plugin zip failed: ${(e as Error).message}`, kind: "err" });
    }
  };

  const handlePluginFolder = async (fileList: FileList) => {
    try {
      const files = await extractFolderTextFiles(fileList);
      const rootName = Object.keys(files)[0]?.split("/")[0] || "imported-plugin";
      const bundle = await importPluginFromFiles(files, rootName, "folder");
      applyPluginBundle(bundle);
    } catch (e: unknown) {
      setNotice({ text: `Plugin folder failed: ${(e as Error).message}`, kind: "err" });
    }
  };

  const handlePluginJson = async (file: File) => {
    try {
      const txt = await file.text();
      const bundle = await importPluginFromFiles({ [file.name]: txt }, file.name, "json");
      applyPluginBundle(bundle);
    } catch (e: unknown) {
      setNotice({ text: `Plugin JSON failed: ${(e as Error).message}`, kind: "err" });
    }
  };

  const createCustomPlugin = () => {
    if (!plName.trim() || !plTool.trim() || !plTarget.trim()) return;
    const id = plName.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
    const toolName = plTool.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    p.setPlugins((prev) => [
      ...prev.filter((x) => x.id !== id),
      {
        id,
        name: plName.trim(),
        description: `Custom ${plType} plugin (${toolName})`,
        version: "1.0.0",
        source: "custom",
        installed: true,
        enabled: true,
        files: {
          "plugin.json": JSON.stringify({ id, name: plName.trim(), tool: toolName, type: plType, target: plTarget.trim() }, null, 2),
          "README.md": `# ${plName.trim()}\n\nCustom ${plType} tool \`${toolName}\`. Invoke with \`@${id}\` in chat.`,
        },
        tools: [
          {
            name: toolName,
            description: `Custom ${plType} tool`,
            type: plType,
            access: plType === "command" ? "write" : "read",
            permission: "auto",
            url: plType === "http" ? plTarget.trim() : undefined,
            method: plType === "http" ? "GET" : undefined,
            command: plType === "command" ? plTarget.trim() : undefined,
            parameters: { type: "object", properties: { input: { type: "string" } } },
          },
        ],
      },
    ]);
    notify("Custom Plugin Added", `@${id} (${toolName})`, "success");
    setPlName("");
    setPlTool("");
    setPlTarget("");
  };

  // --- MCP Handlers ---
  const syncMcpServer = async (srv: McpServerItem) => {
    setSyncingMcp(srv.id);
    setNotice({ text: `Connecting to MCP server ${srv.name}...`, kind: "idle" });
    try {
      const res = await fetch("/api/mcp/rpc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: srv.url, token: srv.token || "", action: "discover" }),
      }).then((r) => r.json());
      if (!res.ok) throw new Error(res.error || "Discovery failed");
      p.setMcpServers((prev) =>
        prev.map((m) => (m.id === srv.id ? { ...m, installed: true, enabled: true, tools: res.tools || [] } : m))
      );
      notify(`MCP Synced: ${srv.name}`, `${res.count} tools ready (@${srv.name})`, "success");
    } catch (e: unknown) {
      notify(`MCP Error: ${srv.name}`, (e as Error).message, "error");
    } finally {
      setSyncingMcp(null);
    }
  };

  const addCustomMcp = async () => {
    if (!mcpName.trim() || !mcpUrl.trim()) return;
    const item: McpServerItem = {
      id: mcpName.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-"),
      name: mcpName.trim(),
      description: "Custom Streamable HTTP MCP server",
      url: mcpUrl.trim(),
      token: mcpToken.trim(),
      source: "custom",
      installed: true,
      enabled: true,
      tools: [],
    };
    p.setMcpServers((prev) => [...prev.filter((m) => m.id !== item.id), item]);
    setMcpName("");
    setMcpUrl("");
    setMcpToken("");
    await syncMcpServer(item);
  };

  // --- Sandbox Shell Execution ---
  const runSandboxCmd = async () => {
    if (!cmdInput.trim()) return;
    setRunningCmd(true);
    try {
      const res = await fetch("/api/exec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: cmdInput, files: p.workspaceFiles }),
      }).then((r) => r.json());
      if (!res.ok) throw new Error(res.error || "Exec failed");
      setCmdOutput(
        `$ ${cmdInput}\n[exit ${res.exitCode} · cwd: ${res.cwd}]\n${res.stdout || ""}${
          res.stderr ? "\nSTDERR:\n" + res.stderr : ""
        }`
      );
      notify(
        res.exitCode === 0 ? "Command Done" : `Command Exited (${res.exitCode})`,
        cmdInput.slice(0, 60),
        res.exitCode === 0 ? "success" : "error"
      );
    } catch (e: unknown) {
      setCmdOutput(`Error: ${(e as Error).message}`);
      notify("Command Failed", (e as Error).message, "error");
    } finally {
      setRunningCmd(false);
    }
  };

  const q = search.trim().toLowerCase();
  const matchQ = (name: string, desc: string) =>
    !q || name.toLowerCase().includes(q) || desc.toLowerCase().includes(q);

  const installedSkills = p.skills.filter((s) => s.installed && matchQ(s.name, s.description));
  const availableSkills = p.skills.filter((s) => !s.installed && matchQ(s.name, s.description));
  const installedPlugins = p.plugins.filter((x) => x.installed && matchQ(x.name, x.description));
  const availablePlugins = p.plugins.filter((x) => !x.installed && matchQ(x.name, x.description));
  const installedMcp = p.mcpServers.filter((x) => x.installed && matchQ(x.name, x.description));
  const availableMcp = p.mcpServers.filter((x) => !x.installed && matchQ(x.name, x.description));

  const selectedSkill = selectedSkillId ? p.skills.find((s) => s.id === selectedSkillId) : undefined;
  const selectedPlugin = selectedPluginId ? p.plugins.find((x) => x.id === selectedPluginId) : undefined;

  if (p.view === "skills" && selectedSkill) {
    return (
      <div className="flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="mx-auto max-w-4xl">
          <ItemDetailView
            kind="skill"
            skill={selectedSkill}
            onBack={() => setSelectedSkillId(null)}
            onToggleInstall={() => {
              const nextInst = !selectedSkill.installed;
              p.setSkills((prev) =>
                prev.map((x) => (x.id === selectedSkill.id ? { ...x, installed: nextInst, enabled: nextInst } : x))
              );
              notify(nextInst ? "Skill Installed" : "Skill Uninstalled", selectedSkill.name, "info");
            }}
            onTryInChat={p.onTryInChat}
          />
        </div>
      </div>
    );
  }

  if (p.view === "plugins" && selectedPlugin) {
    return (
      <div className="flex-1 overflow-y-auto p-5 sm:p-6">
        <div className="mx-auto max-w-4xl">
          <ItemDetailView
            kind="plugin"
            plugin={selectedPlugin}
            onBack={() => setSelectedPluginId(null)}
            onToggleInstall={() => {
              const nextInst = !selectedPlugin.installed;
              p.setPlugins((prev) =>
                prev.map((x) => (x.id === selectedPlugin.id ? { ...x, installed: nextInst, enabled: nextInst } : x))
              );
              notify(nextInst ? "Plugin Installed" : "Plugin Uninstalled", selectedPlugin.name, "info");
            }}
            onTryInChat={p.onTryInChat}
            onUpdateToolPermission={(toolName: string, perm: ToolPermission) => {
              p.setPlugins((prev) =>
                prev.map((x) =>
                  x.id === selectedPlugin.id
                    ? { ...x, tools: (x.tools || []).map((t) => (t.name === toolName ? { ...t, permission: perm } : t)) }
                    : x
                )
              );
              notify("Permission Updated", `${toolName} → ${perm}`, "info");
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-6">
      <div className="mx-auto max-w-4xl space-y-6">
        {notice.text && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs ${
              notice.kind === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : notice.kind === "err"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                : "border-white/10 bg-[#0f1420] text-slate-300"
            }`}
          >
            {notice.text}
          </div>
        )}

        {(p.view === "skills" || p.view === "plugins" || p.view === "mcp") && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              className="w-full rounded-xl border border-white/10 bg-[#0f1420] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${p.view}...`}
            />
          </div>
        )}

        {/* API CONFIG VIEW */}
        {p.view === "api" && (
          <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0f1420] p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <KeyRound className="h-4 w-4 text-emerald-400" /> Kaggle OpenAI API Configuration
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-400">OpenAI Base URL (from Kaggle Cell 5)</label>
                <input className={inputCls} value={p.baseUrl} onChange={(e) => p.setBaseUrl(e.target.value)} placeholder="https://xxxx.trycloudflare.com/v1" />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">API Key</label>
                <input type="password" className={inputCls} value={p.apiKey} onChange={(e) => p.setApiKey(e.target.value)} placeholder="sk-qwen4-..." />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Model ID</label>
                <input className={inputCls} value={p.model} onChange={(e) => p.setModel(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Reasoning Effort</label>
                <select
                  className={inputCls}
                  value={p.effort}
                  onChange={(e) => {
                    p.setEffort(e.target.value);
                    p.setTemperature(e.target.value === "none" ? 0.7 : 1.0);
                  }}
                >
                  <option value="none">none — Fastest direct answer</option>
                  <option value="low">low — Balanced reasoning</option>
                  <option value="high">high — Deep reasoning</option>
                  <option value="xhigh">xhigh — Max reasoning</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Max Tokens</label>
                  <input type="number" className={inputCls} value={p.maxTokens} onChange={(e) => p.setMaxTokens(Number(e.target.value))} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Temperature</label>
                  <input type="number" step="0.05" className={inputCls} value={p.temperature} onChange={(e) => p.setTemperature(Number(e.target.value))} />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-slate-400">System Prompt (optional)</label>
                <textarea rows={3} className={inputCls} value={p.sysPrompt} onChange={(e) => p.setSysPrompt(e.target.value)} placeholder="Custom agent instructions..." />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#0a0d14] p-3 text-xs text-slate-200">
              <input type="checkbox" checked={p.agentMode} onChange={(e) => p.setAgentMode(e.target.checked)} className="h-4 w-4 accent-emerald-500" />
              <span>Enable Full Agentic Tool-Calling Loop (Skills + Plugins + Shell/Code Sandbox + MCP)</span>
            </label>
            <button onClick={testApi} className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400">
              Test Connection
            </button>
          </div>
        )}

        {/* SKILLS MARKETPLACE & INSTALLER */}
        {p.view === "skills" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Sparkles className="h-5 w-5 text-emerald-400" /> Skills &amp; Marketplace
                </h2>
                <p className="text-xs text-slate-400">
                  Upload any Skill <code>.zip</code> or folder (auto-reads <code>SKILL.md</code> name, description, instructions &amp; references) or install from the catalog.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input ref={skillZipRef} type="file" accept=".zip" className="hidden" onChange={(e) => e.target.files?.[0] && handleSkillZip(e.target.files[0])} />
                <input
                  ref={skillFolderRef}
                  type="file"
                  className="hidden"
                  {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                  onChange={(e) => e.target.files && handleSkillFolder(e.target.files)}
                />
                <button onClick={() => skillZipRef.current?.click()} className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">
                  <Upload className="h-3.5 w-3.5" /> Upload Skill (.zip)
                </button>
                <button onClick={() => skillFolderRef.current?.click()} className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10">
                  <FolderUp className="h-3.5 w-3.5" /> Upload Folder
                </button>
              </div>
            </div>

            {/* Installed Skills */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Installed Skills ({installedSkills.length})
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {installedSkills.map((s) => (
                  <div key={s.id} className="flex flex-col justify-between rounded-2xl border border-emerald-500/25 bg-[#0f1420] p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{s.name}</span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">
                          {s.source}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{s.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={s.enabled}
                          onChange={() => p.setSkills((prev) => prev.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}
                          className="h-3.5 w-3.5 accent-emerald-500"
                        />
                        {s.enabled ? "Enabled" : "Disabled"}
                      </label>
                      <div className="flex gap-1.5">
                        <button onClick={() => setSelectedSkillId(s.id)} className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10">
                          <Eye className="h-3 w-3" /> Details &amp; Files ({Object.keys(s.files || {}).length || 1})
                        </button>
                        <button onClick={() => p.onTryInChat(`/${s.name} `)} className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20">
                          <MessageSquare className="h-3 w-3" /> Use
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Marketplace Not Installed */}
            {availableSkills.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Marketplace — Not Installed ({availableSkills.length})
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableSkills.map((s) => (
                    <div key={s.id} className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d111a] p-4">
                      <div>
                        <div className="text-sm font-semibold text-white">{s.name}</div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{s.description}</p>
                      </div>
                      <button
                        onClick={() => p.setSkills((prev) => prev.map((x) => (x.id === s.id ? { ...x, installed: true, enabled: true } : x)))}
                        className="mt-4 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        + Install Skill
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Inline Skill Creator */}
            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <div className="text-xs font-semibold text-white">Create Skill Inline (SKILL.md)</div>
              <input className={inputCls} value={newSkillName} onChange={(e) => setNewSkillName(e.target.value)} placeholder="Skill name (e.g. rust-expert)" />
              <textarea rows={3} className={inputCls} value={newSkillBody} onChange={(e) => setNewSkillBody(e.target.value)} placeholder="Markdown instructions for Qwen4..." />
              <button onClick={createInlineSkill} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10">
                + Create &amp; Install Skill
              </button>
            </div>
          </>
        )}

        {/* PLUGINS MARKETPLACE & INSTALLER (.zip, folder, .json, custom) */}
        {p.view === "plugins" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Blocks className="h-5 w-5 text-sky-400" /> Plugins &amp; Marketplace
                </h2>
                <p className="text-xs text-slate-400">
                  Install full Plugin bundles via <code>.zip</code>, Folder, or <code>.json</code> — automatically unpacks <code>plugin.json</code>, bundled Skills, Tools, and <code>mcp_config.json</code>.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input ref={pluginZipRef} type="file" accept=".zip" className="hidden" onChange={(e) => e.target.files?.[0] && handlePluginZip(e.target.files[0])} />
                <input
                  ref={pluginFolderRef}
                  type="file"
                  className="hidden"
                  {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
                  onChange={(e) => e.target.files && handlePluginFolder(e.target.files)}
                />
                <input ref={pluginJsonRef} type="file" accept=".json" className="hidden" onChange={(e) => e.target.files?.[0] && handlePluginJson(e.target.files[0])} />
                <button onClick={() => pluginZipRef.current?.click()} className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">
                  <Upload className="h-3.5 w-3.5" /> Upload Plugin (.zip)
                </button>
                <button onClick={() => pluginFolderRef.current?.click()} className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10">
                  <FolderUp className="h-3.5 w-3.5" /> Folder
                </button>
                <button onClick={() => pluginJsonRef.current?.click()} className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10">
                  <FileCode2 className="h-3.5 w-3.5" /> .json
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                Installed Plugins ({installedPlugins.length})
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {installedPlugins.map((pl) => (
                  <div key={pl.id} className="flex flex-col justify-between rounded-2xl border border-sky-500/25 bg-[#0f1420] p-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{pl.name}</span>
                        <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs text-sky-300">{pl.source}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{pl.description}</p>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={pl.enabled}
                          onChange={() => p.setPlugins((prev) => prev.map((x) => (x.id === pl.id ? { ...x, enabled: !x.enabled } : x)))}
                          className="h-3.5 w-3.5 accent-emerald-500"
                        />
                        {pl.enabled ? "Enabled" : "Disabled"}
                      </label>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => setSelectedPluginId(pl.id)}
                          className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                        >
                          <Eye className="h-3 w-3" /> Details &amp; Files ({Object.keys(pl.files || {}).length || 1})
                        </button>
                        <button
                          onClick={() => p.onTryInChat(`@${pl.id} `)}
                          className="flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <MessageSquare className="h-3 w-3" /> Use
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {availablePlugins.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Marketplace — Not Installed ({availablePlugins.length})
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {availablePlugins.map((pl) => (
                    <div key={pl.id} className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d111a] p-4">
                      <div>
                        <div className="text-sm font-semibold text-white">{pl.name}</div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{pl.description}</p>
                      </div>
                      <button
                        onClick={() => p.setPlugins((prev) => prev.map((x) => (x.id === pl.id ? { ...x, installed: true, enabled: true } : x)))}
                        className="mt-4 w-full rounded-xl border border-sky-500/40 bg-sky-500/10 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
                      >
                        + Install Plugin
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <div className="text-xs font-semibold text-white">Create Custom Tool Plugin</div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input className={inputCls} value={plName} onChange={(e) => setPlName(e.target.value)} placeholder="Plugin name" />
                <input className={inputCls} value={plTool} onChange={(e) => setPlTool(e.target.value)} placeholder="Tool function name" />
                <select className={inputCls} value={plType} onChange={(e) => setPlType(e.target.value as "http" | "command")}>
                  <option value="http">HTTP API Endpoint</option>
                  <option value="command">Sandbox Shell Command</option>
                </select>
                <input className={inputCls} value={plTarget} onChange={(e) => setPlTarget(e.target.value)} placeholder="URL or Command (use {input})" />
              </div>
              <button onClick={createCustomPlugin} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10">
                + Add Custom Plugin
              </button>
            </div>
          </>
        )}

        {/* MCP MARKETPLACE & CONNECTOR */}
        {p.view === "mcp" && (
          <>
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <PlugZap className="h-5 w-5 text-violet-400" /> MCP Servers &amp; Marketplace
              </h2>
              <p className="text-xs text-slate-400">
                Connect remote Streamable HTTP MCP servers directly through Vercel&apos;s server-side MCP proxy (zero CORS issues).
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-violet-400">
                Installed MCP Servers ({installedMcp.length})
              </div>
              <div className="grid gap-3">
                {installedMcp.map((m) => (
                  <div key={m.id} className="space-y-3 rounded-2xl border border-violet-500/25 bg-[#0f1420] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">{m.name}</span>
                          <span className="rounded-full bg-violet-500/15 px-2 py-0.5 text-xs text-violet-300">
                            {m.tools.length} tools
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">{m.url}</div>
                        <p className="mt-1 text-xs text-slate-400">{m.description}</p>
                      </div>
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-200">
                        <input
                          type="checkbox"
                          checked={m.enabled}
                          onChange={() => p.setMcpServers((prev) => prev.map((x) => (x.id === m.id ? { ...x, enabled: !x.enabled } : x)))}
                          className="h-4 w-4 accent-emerald-500"
                        />
                        Enabled
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="password"
                        className={`${inputCls} max-w-sm`}
                        value={m.token || ""}
                        onChange={(e) => p.setMcpServers((prev) => prev.map((x) => (x.id === m.id ? { ...x, token: e.target.value } : x)))}
                        placeholder="Bearer Token (e.g. KGAT_... for Kaggle)"
                      />
                      <button
                        onClick={() => syncMcpServer(m)}
                        disabled={syncingMcp === m.id}
                        className="flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${syncingMcp === m.id ? "animate-spin" : ""}`} />
                        Sync Tools
                      </button>
                      <button
                        onClick={() => p.setMcpServers((prev) => prev.map((x) => (x.id === m.id ? { ...x, installed: false, enabled: false } : x)))}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/20"
                      >
                        Uninstall
                      </button>
                    </div>
                    {m.tools.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.tools.slice(0, 12).map((t) => (
                          <span key={t.name} className="rounded-md border border-white/10 bg-[#0a0d14] px-2 py-0.5 font-mono text-xs text-slate-300">
                            {t.name}
                          </span>
                        ))}
                        {m.tools.length > 12 && (
                          <span className="text-xs text-slate-500">+{m.tools.length - 12} more</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {availableMcp.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  MCP Marketplace — Not Installed ({availableMcp.length})
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {availableMcp.map((m) => (
                    <div key={m.id} className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d111a] p-4">
                      <div>
                        <div className="text-sm font-semibold text-white">{m.name}</div>
                        <div className="truncate text-xs text-slate-500">{m.url}</div>
                        <p className="mt-1.5 text-xs text-slate-400">{m.description}</p>
                      </div>
                      <button
                        onClick={() => p.setMcpServers((prev) => prev.map((x) => (x.id === m.id ? { ...x, installed: true } : x)))}
                        className="mt-4 w-full rounded-xl border border-violet-500/40 bg-violet-500/10 py-1.5 text-xs font-semibold text-violet-300 hover:bg-violet-500/20"
                      >
                        + Install MCP Server
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <div className="text-xs font-semibold text-white">Connect Custom Remote MCP Server</div>
              <div className="grid gap-2 sm:grid-cols-3">
                <input className={inputCls} value={mcpName} onChange={(e) => setMcpName(e.target.value)} placeholder="Name" />
                <input className={inputCls} value={mcpUrl} onChange={(e) => setMcpUrl(e.target.value)} placeholder="https://.../mcp" />
                <input type="password" className={inputCls} value={mcpToken} onChange={(e) => setMcpToken(e.target.value)} placeholder="Bearer token (optional)" />
              </div>
              <button onClick={addCustomMcp} className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400">
                <Plus className="h-3.5 w-3.5" /> Connect &amp; Sync MCP
              </button>
            </div>
          </>
        )}

        {/* SANDBOX TERMINAL & WORKSPACE FILES */}
        {p.view === "terminal" && (
          <div className="space-y-5">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Terminal className="h-5 w-5 text-amber-400" /> Agent Shell Sandbox &amp; Workspace Files
              </h2>
              <p className="text-xs text-slate-400">
                Real Linux/Node.js command execution environment shared with Qwen4&apos;s <code>run_command</code>, <code>run_code</code>, and <code>write_file</code> tools.
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <div className="flex gap-2">
                <input
                  className={`${inputCls} font-mono`}
                  value={cmdInput}
                  onChange={(e) => setCmdInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && runSandboxCmd()}
                  placeholder="Enter shell command (e.g. node -e 'console.log(2+2)')"
                />
                <button
                  onClick={runSandboxCmd}
                  disabled={runningCmd}
                  className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {runningCmd ? "Running..." : "Run Command"}
                </button>
              </div>
              <pre className="min-h-[160px] max-h-72 overflow-auto rounded-xl border border-white/10 bg-[#0a0d14] p-3 font-mono text-xs text-emerald-300 whitespace-pre-wrap">
                {cmdOutput || "# Output from sandbox execution will appear here..."}
              </pre>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">
                  Workspace Files ({Object.keys(p.workspaceFiles).length})
                </span>
                <button
                  onClick={() => {
                    const name = `script_${Object.keys(p.workspaceFiles).length + 1}.js`;
                    p.setWorkspaceFiles((prev) => ({ ...prev, [name]: "console.log('Hello from Qwen4 Sandbox!');\n" }));
                    setActiveFile(name);
                  }}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white hover:bg-white/10"
                >
                  + New File
                </button>
              </div>
              {Object.keys(p.workspaceFiles).length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-[#0a0d14] p-4 text-xs text-slate-400">
                  No workspace files yet. Ask Qwen4 to write code or click &quot;+ New File&quot;.
                </div>
              ) : (
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="space-y-1">
                    {Object.keys(p.workspaceFiles).sort().map((fname) => (
                      <div
                        key={fname}
                        onClick={() => setActiveFile(fname)}
                        className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs ${
                          activeFile === fname ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5"
                        }`}
                      >
                        <span className="truncate">{fname}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            p.setWorkspaceFiles((prev) => {
                              const next = { ...prev };
                              delete next[fname];
                              return next;
                            });
                            if (activeFile === fname) setActiveFile(null);
                          }}
                          className="text-rose-300 hover:text-rose-200"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="md:col-span-2">
                    {activeFile && p.workspaceFiles[activeFile] !== undefined ? (
                      <textarea
                        rows={10}
                        className={`${inputCls} font-mono`}
                        value={p.workspaceFiles[activeFile]}
                        onChange={(e) => p.setWorkspaceFiles((prev) => ({ ...prev, [activeFile]: e.target.value }))}
                      />
                    ) : (
                      <div className="rounded-xl border border-white/10 bg-[#0a0d14] p-4 text-xs text-slate-500">
                        Select a file to view or edit.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
