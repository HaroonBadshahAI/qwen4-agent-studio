"use client";

import { useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { ChatHistorySidebar } from "@/components/ChatHistorySidebar";
import { ModulesManager, type StudioView } from "@/components/ModulesManager";
import { PreviewPane } from "@/components/PreviewPane";
import { ToastContainer } from "@/components/ToastContainer";
import { MARKETPLACE_MCP, MARKETPLACE_PLUGINS, MARKETPLACE_SKILLS } from "@/lib/catalog";
import {
  AlertCircle,
  Blocks,
  CheckCircle2,
  Code2,
  Eye,
  ImagePlus,
  KeyRound,
  Loader2,
  MessageSquare,
  PlugZap,
  Send,
  Sparkles,
  Terminal,
  Wrench,
  X,
} from "lucide-react";
import type {
  ChatMessage,
  ChatThread,
  McpServerItem,
  PluginItem,
  PreviewState,
  SkillItem,
  ToastItem,
  ToolStep,
} from "@/types/agent";

const STARTERS = [
  "Run a Node.js script in the sandbox to compute the first 15 Fibonacci numbers and print the output.",
  "Build an interactive dark-mode Pomodoro timer app with sound and preview it live.",
  "Write a helper script to workspace file hello.js and run it using run_command.",
];

function extractPreviewableCode(markdown: string): { html: string; title: string } | null {
  const htmlMatch = markdown.match(/```(?:html|htm|svg)\s*\n([\s\S]*?)```/i);
  if (htmlMatch) return { html: htmlMatch[1].trim(), title: "Generated HTML Preview" };
  const cssMatch = markdown.match(/```css\s*\n([\s\S]*?)```/i);
  const jsMatch = markdown.match(/```(?:javascript|js)\s*\n([\s\S]*?)```/i);
  if (cssMatch || jsMatch) {
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{font-family:system-ui,sans-serif;padding:24px;background:#0a0d14;color:#e6edf3;}${
      cssMatch ? cssMatch[1] : ""
    }</style></head><body><div id="app"></div><script>${jsMatch ? jsMatch[1] : ""}<\/script></body></html>`;
    return { html, title: "Generated JS/CSS Preview" };
  }
  return null;
}

function makeThread(): ChatThread {
  return {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: "New Chat",
    updatedAt: Date.now(),
    messages: [],
  };
}

export default function StudioPage() {
  const [view, setView] = useState<StudioView>("chat");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("Qwen4-35B-A3B");
  const [effort, setEffort] = useState("low");
  const [maxTokens, setMaxTokens] = useState(8192);
  const [temperature, setTemperature] = useState(0.7);
  const [sysPrompt, setSysPrompt] = useState("");
  const [agentMode, setAgentMode] = useState(true);
  const [connected, setConnected] = useState(false);

  const [skills, setSkills] = useState<SkillItem[]>(MARKETPLACE_SKILLS);
  const [plugins, setPlugins] = useState<PluginItem[]>(MARKETPLACE_PLUGINS);
  const [mcpServers, setMcpServers] = useState<McpServerItem[]>(MARKETPLACE_MCP);
  const [workspaceFiles, setWorkspaceFiles] = useState<Record<string, string>>({});

  const [threads, setThreads] = useState<ChatThread[]>([makeThread()]);
  const [activeThreadId, setActiveThreadId] = useState<string>("");
  const [prompt, setPrompt] = useState("");
  const [attachedImage, setAttachedImage] = useState<{ name: string; dataUrl: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState<PreviewState>({ open: false, title: "Live Preview", html: "" });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [paletteIndex, setPaletteIndex] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const pushToast = (t: Omit<ToastItem, "id">) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4500);
  };

  // Hydrate persisted state from localStorage
  useEffect(() => {
    try {
      const savedUrl = localStorage.getItem("qwen4_baseUrl") || "";
      setBaseUrl(savedUrl);
      setApiKey(localStorage.getItem("qwen4_apiKey") || "");
      setModel(localStorage.getItem("qwen4_model") || "Qwen4-35B-A3B");
      setEffort(localStorage.getItem("qwen4_effort") || "low");
      setSysPrompt(localStorage.getItem("qwen4_sysPrompt") || "");
      if (savedUrl) setConnected(true);

      const sSkills = localStorage.getItem("qwen4_v2_skills");
      if (sSkills) setSkills(JSON.parse(sSkills));
      const sPlugins = localStorage.getItem("qwen4_v2_plugins");
      if (sPlugins) setPlugins(JSON.parse(sPlugins));
      const sMcp = localStorage.getItem("qwen4_v2_mcp");
      if (sMcp) setMcpServers(JSON.parse(sMcp));
      const sFiles = localStorage.getItem("qwen4_v2_files");
      if (sFiles) setWorkspaceFiles(JSON.parse(sFiles));
      const sThreads = localStorage.getItem("qwen4_v2_threads");
      if (sThreads) {
        const parsed: ChatThread[] = JSON.parse(sThreads);
        if (parsed.length > 0) {
          setThreads(parsed);
          setActiveThreadId(parsed[0].id);
        }
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!activeThreadId && threads.length > 0) {
      setActiveThreadId(threads[0].id);
    }
  }, [activeThreadId, threads]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("qwen4_baseUrl", baseUrl);
    localStorage.setItem("qwen4_apiKey", apiKey);
    localStorage.setItem("qwen4_model", model);
    localStorage.setItem("qwen4_effort", effort);
    localStorage.setItem("qwen4_sysPrompt", sysPrompt);
    localStorage.setItem("qwen4_v2_skills", JSON.stringify(skills));
    localStorage.setItem("qwen4_v2_plugins", JSON.stringify(plugins));
    localStorage.setItem("qwen4_v2_mcp", JSON.stringify(mcpServers));
    localStorage.setItem("qwen4_v2_files", JSON.stringify(workspaceFiles));
    localStorage.setItem("qwen4_v2_threads", JSON.stringify(threads));
  }, [hydrated, baseUrl, apiKey, model, effort, sysPrompt, skills, plugins, mcpServers, workspaceFiles, threads]);

  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];
  const messages = activeThread?.messages || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const updateActiveMessages = (updater: (prev: ChatMessage[]) => ChatMessage[], titleHint?: string) => {
    setThreads((prev) =>
      prev.map((t) => {
        if (t.id !== activeThread.id) return t;
        const nextMsgs = updater(t.messages);
        const title =
          t.title === "New Chat" && titleHint
            ? titleHint.slice(0, 38) + (titleHint.length > 38 ? "..." : "")
            : t.title;
        return { ...t, title, updatedAt: Date.now(), messages: nextMsgs };
      })
    );
  };

  const createNewThread = () => {
    const t = makeThread();
    setThreads((prev) => [t, ...prev]);
    setActiveThreadId(t.id);
    setView("chat");
  };

  const deleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (next.length === 0) {
        const fresh = makeThread();
        setActiveThreadId(fresh.id);
        return [fresh];
      }
      if (activeThreadId === id) setActiveThreadId(next[0].id);
      return next;
    });
  };

  const handleImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => setAttachedImage({ name: file.name, dataUrl: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? prompt).trim();
    if (!text && !attachedImage) return;
    const cleanBase = baseUrl.trim().replace(/\/+$/, "");
    if (!cleanBase) {
      setView("api");
      return;
    }

    const img = attachedImage;
    setPrompt("");
    setAttachedImage(null);
    setSending(true);
    setView("chat");

    const userMsg: ChatMessage = {
      id: `m_${Date.now()}_u`,
      role: "user",
      content: text || "[Image attached]",
      imageUrl: img?.dataUrl,
    };

    const nextHistory = [...messages, userMsg];
    updateActiveMessages(() => nextHistory, text || "Image prompt");

    const apiMessages: Array<{ role: string; content: unknown }> = [];
    if (sysPrompt.trim()) apiMessages.push({ role: "system", content: sysPrompt.trim() });
    nextHistory.forEach((m) => {
      if (m.role === "user" && m.imageUrl) {
        apiMessages.push({
          role: "user",
          content: [
            { type: "text", text: m.content },
            { type: "image_url", image_url: { url: m.imageUrl } },
          ],
        });
      } else {
        apiMessages.push({ role: m.role, content: m.content });
      }
    });

    const activeSkills = skills.filter((s) => s.installed && s.enabled);
    const activePlugins = plugins.filter((p) => p.installed && p.enabled);
    const activeMcp = mcpServers.filter((m) => m.installed && m.enabled);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          base_url: cleanBase,
          api_key: apiKey.trim(),
          model: model.trim() || "Qwen4-35B-A3B",
          messages: apiMessages,
          reasoning_effort: effort,
          max_tokens: maxTokens,
          temperature,
          agent_mode: agentMode,
          skills: activeSkills,
          plugins: activePlugins,
          mcp_servers: activeMcp,
          workspace_files: workspaceFiles,
        }),
      }).then((r) => r.json());

      if (!res.ok) throw new Error(res.error || "Agent request failed");
      setConnected(true);

      if (res.workspace_files) {
        setWorkspaceFiles(res.workspace_files);
      }

      const steps: ToolStep[] = res.steps || [];
      let msgPreview: ChatMessage["preview"] | undefined = res.preview || undefined;
      if (!msgPreview) {
        const detected = extractPreviewableCode(res.content || "");
        if (detected) msgPreview = detected;
      }
      if (msgPreview) {
        setPreview({ open: true, title: msgPreview.title, html: msgPreview.html });
      }

      updateActiveMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}_a`,
          role: "assistant",
          content: res.content || "(Completed)",
          status: "done",
          reasoning: res.reasoning || undefined,
          steps,
          elapsedSec: res.elapsed_sec,
          preview: msgPreview,
        },
      ]);
      pushToast({
        title: "Response Done",
        detail: `${steps.length} tool call(s) · ${res.elapsed_sec}s${msgPreview ? " · Preview ready" : ""}`,
        kind: "success",
      });
    } catch (e: unknown) {
      const errMsg = (e as Error).message;
      updateActiveMessages((prev) => [
        ...prev,
        {
          id: `m_${Date.now()}_err`,
          role: "assistant",
          status: "error",
          content: `Error: ${errMsg}`,
        },
      ]);
      pushToast({ title: "Response Failed", detail: errMsg.slice(0, 120), kind: "error" });
    } finally {
      setSending(false);
    }
  };

  // Live / (Skills & Commands) and @ (Plugins, MCP, Workspace Files) Command Palette
  const paletteMatch = prompt.match(/(^|\s)([/@])([a-zA-Z0-9._-]*)$/);
  const paletteTrigger = paletteMatch ? paletteMatch[2] : null;
  const paletteQuery = (paletteMatch ? paletteMatch[3] : "").toLowerCase();

  const paletteItems: Array<{ label: string; insert: string; desc: string; tag: string }> =
    paletteTrigger === "/"
      ? [
          ...skills
            .filter((s) => s.installed)
            .map((s) => ({ label: `/${s.name}`, insert: `/${s.name} `, desc: s.description, tag: "Skill" })),
          { label: "/clear", insert: "/clear", desc: "Start a fresh chat thread", tag: "Cmd" },
          { label: "/preview", insert: "/preview", desc: "Toggle Live Code Preview pane", tag: "Cmd" },
          { label: "/terminal", insert: "/terminal", desc: "Open Shell & Code Sandbox", tag: "Cmd" },
        ].filter((x) => !paletteQuery || x.label.toLowerCase().includes(paletteQuery))
      : paletteTrigger === "@"
      ? [
          ...plugins
            .filter((p) => p.installed)
            .map((p) => ({ label: `@${p.id}`, insert: `@${p.id} `, desc: p.description, tag: "Plugin" })),
          ...mcpServers
            .filter((m) => m.installed)
            .map((m) => ({ label: `@${m.name}`, insert: `@${m.name} `, desc: `${m.url} (${m.tools.length} tools)`, tag: "MCP" })),
          ...Object.keys(workspaceFiles).map((f) => ({ label: `@${f}`, insert: `@${f} `, desc: "Workspace file", tag: "File" })),
        ].filter((x) => !paletteQuery || x.label.toLowerCase().includes(paletteQuery))
      : [];

  const applyPaletteItem = (item: { label: string; insert: string }) => {
    if (item.label === "/clear") {
      setPrompt("");
      createNewThread();
      pushToast({ title: "New Chat Started", kind: "info" });
      return;
    }
    if (item.label === "/preview") {
      setPrompt("");
      setPreview((v) => ({ ...v, open: !v.open }));
      return;
    }
    if (item.label === "/terminal") {
      setPrompt("");
      setView("terminal");
      return;
    }
    setPrompt((prev) => prev.replace(/([/@][a-zA-Z0-9._-]*)$/, item.insert));
    setPaletteIndex(0);
    promptRef.current?.focus();
  };

  const handleTryInChat = (prefix: string) => {
    setView("chat");
    setPrompt((prev) => (prev.startsWith(prefix) ? prev : prefix + prev));
    setTimeout(() => promptRef.current?.focus(), 50);
  };

  const counts = {
    skills: skills.filter((s) => s.installed && s.enabled).length,
    plugins: plugins.filter((p) => p.installed && p.enabled).length,
    mcp: mcpServers.filter((m) => m.installed && m.enabled).length,
  };

  const navTabs: Array<{ id: StudioView; label: string; icon: typeof MessageSquare; badge?: number }> = [
    { id: "chat", label: "Chat", icon: MessageSquare },
    { id: "skills", label: "Skills", icon: Sparkles, badge: counts.skills },
    { id: "plugins", label: "Plugins", icon: Blocks, badge: counts.plugins },
    { id: "mcp", label: "MCP", icon: PlugZap, badge: counts.mcp },
    { id: "terminal", label: "Terminal & Files", icon: Terminal, badge: Object.keys(workspaceFiles).length },
    { id: "api", label: "API Config", icon: KeyRound },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0a0d14]">
      <Navbar />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Chat History Sidebar */}
        <ChatHistorySidebar
          threads={threads}
          activeThreadId={activeThread?.id || ""}
          onSelectThread={(id) => {
            setActiveThreadId(id);
            setView("chat");
          }}
          onNewThread={createNewThread}
          onDeleteThread={deleteThread}
          connected={connected && Boolean(baseUrl)}
          modelName={model}
          counts={counts}
          onOpenApiConfig={() => setView("api")}
        />

        {/* Center Main Workspace */}
        <main className="flex min-w-0 flex-1 flex-col">
          {/* Module Navigation Bar */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto border-b border-white/10 bg-[#0f1420] px-4 py-2">
            <div className="flex items-center gap-1">
              {navTabs.map(({ id, label, icon: Icon, badge }) => (
                <button
                  key={id}
                  onClick={() => setView(id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    view === id
                      ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {badge !== undefined && badge > 0 && (
                    <span className="rounded-full bg-white/10 px-1.5 py-0.2 text-xs text-slate-200">
                      {badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button
              onClick={() => setPreview((v) => ({ ...v, open: !v.open }))}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                preview.open
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
              }`}
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </button>
          </div>

          {view !== "chat" ? (
            <ModulesManager
              view={view}
              baseUrl={baseUrl}
              setBaseUrl={setBaseUrl}
              apiKey={apiKey}
              setApiKey={setApiKey}
              model={model}
              setModel={setModel}
              effort={effort}
              setEffort={setEffort}
              maxTokens={maxTokens}
              setMaxTokens={setMaxTokens}
              temperature={temperature}
              setTemperature={setTemperature}
              sysPrompt={sysPrompt}
              setSysPrompt={setSysPrompt}
              agentMode={agentMode}
              setAgentMode={setAgentMode}
              onConnectionStatus={setConnected}
              skills={skills}
              setSkills={setSkills}
              plugins={plugins}
              setPlugins={setPlugins}
              mcpServers={mcpServers}
              setMcpServers={setMcpServers}
              workspaceFiles={workspaceFiles}
              setWorkspaceFiles={setWorkspaceFiles}
              onTryInChat={handleTryInChat}
              onToast={pushToast}
            />
          ) : (
            <>
              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {messages.length === 0 ? (
                  <div className="mx-auto mt-8 max-w-2xl space-y-4">
                    <div className="rounded-2xl border border-white/10 bg-[#0f1420] p-6">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                        <Sparkles className="h-4 w-4" /> Qwen4 Interactive Agent Ready
                      </div>
                      <h2 className="mt-2 text-xl font-bold text-white">
                        Run commands, build apps, use Skills, Plugins &amp; MCP
                      </h2>
                      <p className="mt-1.5 text-sm text-slate-400">
                        Active:{" "}
                        <span className="text-slate-200">{counts.skills} Skills</span> ·{" "}
                        <span className="text-slate-200">{counts.plugins} Plugins</span> ·{" "}
                        <span className="text-slate-200">{counts.mcp} MCP</span> ·{" "}
                        <span className="text-slate-200">Linux/Node Shell Sandbox</span>
                      </p>
                      <div className="mt-5 grid gap-2">
                        {STARTERS.map((s) => (
                          <button
                            key={s}
                            onClick={() => sendMessage(s)}
                            className="rounded-xl border border-white/10 bg-[#0a0d14] px-4 py-3 text-left text-xs text-slate-300 transition hover:border-emerald-500/40 hover:text-white"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`mx-auto max-w-3xl rounded-2xl border p-4 text-sm leading-relaxed ${
                        m.role === "user"
                          ? "border-sky-500/25 bg-[#111c2e] text-slate-100"
                          : "border-white/10 bg-[#0f1420] text-slate-200"
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                        <span className="flex items-center gap-2 font-semibold uppercase tracking-wider">
                          <span>{m.role === "user" ? "You" : model}</span>
                          {m.role === "assistant" && m.status === "done" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium normal-case text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Done
                            </span>
                          )}
                          {m.role === "assistant" && m.status === "error" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs font-medium normal-case text-rose-300">
                              <AlertCircle className="h-3 w-3" /> Failed
                            </span>
                          )}
                        </span>
                        {m.elapsedSec !== undefined && (
                          <span className="font-mono">
                            {(m.steps || []).length} tool calls · {m.elapsedSec}s
                          </span>
                        )}
                      </div>

                      {m.reasoning && (
                        <details className="mb-3 rounded-xl border border-white/10 bg-[#0a0d14] px-3 py-2 text-xs text-slate-400">
                          <summary className="cursor-pointer font-medium text-sky-400">Thinking Trace</summary>
                          <div className="mt-2 whitespace-pre-wrap">{m.reasoning}</div>
                        </details>
                      )}

                      {m.steps && m.steps.length > 0 && (
                        <div className="mb-3 space-y-1.5">
                          {m.steps.map((st, idx) => (
                            <details
                              key={idx}
                              className="rounded-xl border border-amber-500/20 bg-[#0a0d14] px-3 py-2 text-xs text-slate-300"
                            >
                              <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-amber-300">
                                <Wrench className="h-3.5 w-3.5" /> Tool: {st.tool}
                              </summary>
                              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-xs text-slate-400">
                                Args: {JSON.stringify(st.args, null, 2)}
                                {"\n"}Result: {st.result}
                              </pre>
                            </details>
                          ))}
                        </div>
                      )}

                      <div className="whitespace-pre-wrap break-words">{m.content}</div>

                      {m.imageUrl && (
                        <img
                          src={m.imageUrl}
                          alt="Uploaded"
                          className="mt-3 max-h-56 rounded-xl border border-white/10"
                        />
                      )}

                      {m.preview && (
                        <div className="mt-3">
                          <button
                            onClick={() => setPreview({ open: true, title: m.preview!.title, html: m.preview!.html })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                          >
                            <Code2 className="h-3.5 w-3.5" /> Open Live Preview: {m.preview.title}
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}

                {sending && (
                  <div className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-white/10 bg-[#0f1420] px-4 py-3 text-xs text-slate-300">
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                    Qwen4 Agent is thinking and executing tools...
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Composer */}
              <div className="relative border-t border-white/10 bg-[#0f1420] p-3 sm:p-4">
                <div className="relative mx-auto max-w-3xl space-y-2">
                  {/* Slash (/) and Mention (@) Command Palette */}
                  {paletteItems.length > 0 && (
                    <div className="absolute bottom-full left-0 right-0 z-30 mb-2 max-h-60 overflow-y-auto rounded-xl border border-white/15 bg-[#121826] p-1.5 shadow-2xl">
                      <div className="px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        {paletteTrigger === "/" ? "Skills & Slash Commands (/)" : "Plugins, MCP & Files (@)"}
                      </div>
                      {paletteItems.map((it, idx) => (
                        <button
                          key={it.label}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyPaletteItem(it);
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                            idx === paletteIndex ? "bg-emerald-500/15 text-white" : "text-slate-300 hover:bg-white/5"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono font-semibold text-emerald-300">{it.label}</span>
                            <span className="ml-2 truncate text-slate-400">{it.desc.slice(0, 70)}</span>
                          </div>
                          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-xs text-slate-300">
                            {it.tag}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {attachedImage && (
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <img src={attachedImage.dataUrl} alt="Preview" className="h-10 rounded-lg border border-white/10" />
                      <span className="truncate">{attachedImage.name}</span>
                      <button onClick={() => setAttachedImage(null)} className="rounded bg-rose-500/15 p-1 text-rose-300">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleImage(e.target.files[0])}
                    />
                    <button
                      onClick={() => fileRef.current?.click()}
                      title="Attach image for Vision"
                      className="rounded-xl border border-white/10 bg-[#0a0d14] p-2.5 text-slate-300 hover:border-sky-400/50 hover:text-white"
                    >
                      <ImagePlus className="h-4 w-4" />
                    </button>
                    <textarea
                      ref={promptRef}
                      rows={1}
                      value={prompt}
                      onChange={(e) => {
                        setPrompt(e.target.value);
                        setPaletteIndex(0);
                      }}
                      onKeyDown={(e) => {
                        if (paletteItems.length > 0) {
                          if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setPaletteIndex((i) => (i + 1) % paletteItems.length);
                            return;
                          }
                          if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setPaletteIndex((i) => (i - 1 + paletteItems.length) % paletteItems.length);
                            return;
                          }
                          if (e.key === "Enter" || e.key === "Tab") {
                            e.preventDefault();
                            applyPaletteItem(paletteItems[paletteIndex] || paletteItems[0]);
                            return;
                          }
                        }
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendMessage();
                        }
                      }}
                      placeholder="Type / for Skills, @ for Plugins/MCP/Files, or ask Qwen4 anything..."
                      className="max-h-36 min-h-[42px] flex-1 resize-y rounded-xl border border-white/10 bg-[#0a0d14] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                    />
                    <button
                      onClick={() => sendMessage()}
                      disabled={sending}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </main>

        <PreviewPane preview={preview} onClose={() => setPreview((v) => ({ ...v, open: false }))} />
      </div>

      <ToastContainer toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((x) => x.id !== id))} />
    </div>
  );
}
