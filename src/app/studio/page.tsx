"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { StudioSidebar } from "@/components/StudioSidebar";
import { PreviewPane } from "@/components/PreviewPane";
import {
  Code2,
  Eye,
  ImagePlus,
  Loader2,
  Send,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import type {
  ChatMessage,
  FilmItem,
  McpServerItem,
  PluginItem,
  PreviewState,
  SkillItem,
  ToolStep,
} from "@/types/agent";

const STARTERS = [
  "Build an interactive dark-mode Pomodoro timer app with sound and preview it live.",
  "Use the word-motion-films skill and generate_speech tool to make a 15s narrated MP4.",
  "List my available Kaggle MCP tools and check my current Kaggle GPU quota.",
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

export default function StudioPage() {
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("Qwen4-35B-A3B");
  const [effort, setEffort] = useState("low");
  const [maxTokens, setMaxTokens] = useState(2048);
  const [temperature, setTemperature] = useState(0.7);
  const [sysPrompt, setSysPrompt] = useState("");
  const [agentMode, setAgentMode] = useState(true);

  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [enabledSkills, setEnabledSkills] = useState<Set<string>>(new Set());
  const [plugins, setPlugins] = useState<PluginItem[]>([]);
  const [enabledPlugins, setEnabledPlugins] = useState<Set<string>>(new Set());
  const [mcpServers, setMcpServers] = useState<McpServerItem[]>([]);
  const [enabledMcp, setEnabledMcp] = useState<Set<string>>(new Set());
  const [films, setFilms] = useState<FilmItem[]>([]);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const [attachedImage, setAttachedImage] = useState<{ name: string; dataUrl: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [preview, setPreview] = useState<PreviewState>({ open: false, title: "Live Preview", html: "" });

  const fileRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Hydrate saved connection fields
  useEffect(() => {
    setBaseUrl(localStorage.getItem("qwen4_baseUrl") || "");
    setApiKey(localStorage.getItem("qwen4_apiKey") || "");
    setModel(localStorage.getItem("qwen4_model") || "Qwen4-35B-A3B");
    setEffort(localStorage.getItem("qwen4_effort") || "low");
    setSysPrompt(localStorage.getItem("qwen4_sysPrompt") || "");
  }, []);

  useEffect(() => { localStorage.setItem("qwen4_baseUrl", baseUrl); }, [baseUrl]);
  useEffect(() => { localStorage.setItem("qwen4_apiKey", apiKey); }, [apiKey]);
  useEffect(() => { localStorage.setItem("qwen4_model", model); }, [model]);
  useEffect(() => { localStorage.setItem("qwen4_effort", effort); }, [effort]);
  useEffect(() => { localStorage.setItem("qwen4_sysPrompt", sysPrompt); }, [sysPrompt]);

  const refreshMeta = useCallback(async () => {
    try {
      const [sk, pl, mc, fl] = await Promise.all([
        fetch("/api/skills").then((r) => r.json()),
        fetch("/api/plugins").then((r) => r.json()),
        fetch("/api/mcp").then((r) => r.json()),
        fetch("/api/films").then((r) => r.json()),
      ]);
      setSkills(sk.skills || []);
      setEnabledSkills((prev) => (prev.size ? prev : new Set((sk.skills || []).map((s: SkillItem) => s.id))));
      setPlugins(pl.plugins || []);
      setEnabledPlugins((prev) =>
        prev.size
          ? prev
          : new Set((pl.plugins || []).filter((x: PluginItem) => x.enabled_default !== false).map((x: PluginItem) => x.id))
      );
      setMcpServers(mc.servers || []);
      setEnabledMcp((prev) =>
        prev.size
          ? prev
          : new Set((mc.servers || []).filter((x: McpServerItem) => x.enabled).map((x: McpServerItem) => x.name))
      );
      setFilms(fl.films || []);
    } catch {
      // Backend may be starting
    }
  }, []);

  useEffect(() => {
    refreshMeta();
  }, [refreshMeta]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: "Please paste your Kaggle Qwen4 OpenAI Base URL (ending in /v1) in the API tab on the left first.",
        },
      ]);
      return;
    }

    const img = attachedImage;
    setPrompt("");
    setAttachedImage(null);
    setSending(true);

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text || "[Image attached]",
      imageUrl: img?.dataUrl,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);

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

    try {
      let res: {
        ok: boolean;
        content?: string;
        reasoning?: string;
        steps?: ToolStep[];
        elapsed_sec?: number;
        error?: string;
      };

      const t0 = performance.now();
      const agentResp = await fetch("/api/agent/chat", {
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
          enabled_skills: agentMode ? Array.from(enabledSkills) : [],
          enabled_plugins: agentMode ? Array.from(enabledPlugins) : [],
          enabled_mcp: agentMode ? Array.from(enabledMcp) : [],
        }),
      }).catch(() => null);

      if (agentResp && agentResp.ok) {
        res = await agentResp.json();
      } else {
        // Cloud / Vercel fallback: call the Kaggle OpenAI-compatible endpoint directly from the browser
        const isThinking = effort !== "off";
        const hdrs: Record<string, string> = { "Content-Type": "application/json" };
        if (apiKey.trim()) hdrs["Authorization"] = `Bearer ${apiKey.trim()}`;
        const direct = await fetch(`${cleanBase}/chat/completions`, {
          method: "POST",
          headers: hdrs,
          body: JSON.stringify({
            model: model.trim() || "Qwen4-35B-A3B",
            messages: apiMessages,
            max_tokens: maxTokens,
            temperature,
            top_p: isThinking ? 0.95 : 0.8,
            top_k: 20,
            presence_penalty: isThinking ? 0.0 : 1.5,
            chat_template_kwargs: { reasoning_effort: effort, preserve_thinking: isThinking },
            stream: false,
          }),
        });
        if (!direct.ok) throw new Error(`HTTP ${direct.status}: ${(await direct.text()).slice(0, 300)}`);
        const j = await direct.json();
        const msg = j.choices?.[0]?.message || {};
        res = {
          ok: true,
          content: msg.content || "",
          reasoning: msg.reasoning_content || msg.reasoning || "",
          steps: [],
          elapsed_sec: Number(((performance.now() - t0) / 1000).toFixed(2)),
        };
      }

      if (!res.ok) throw new Error(res.error || "Request failed");

      const steps: ToolStep[] = res.steps || [];
      let msgPreview: ChatMessage["preview"] | undefined;

      for (const st of steps) {
        if (st.tool === "preview_code") {
          try {
            const info = JSON.parse(st.result);
            if (info.preview_url) {
              msgPreview = {
                title: info.title || "Live Preview",
                html: String(st.args?.html || ""),
                url: info.preview_url,
              };
            }
          } catch {
            // ignore parse error
          }
        }
      }
      if (!msgPreview) {
        const detected = extractPreviewableCode(res.content || "");
        if (detected) msgPreview = detected;
      }
      if (msgPreview) {
        setPreview({ open: true, ...msgPreview });
      }
      if (steps.some((s) => s.tool === "render_motion_film")) {
        refreshMeta();
      }

      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: res.content || "(Completed)",
          reasoning: res.reasoning || undefined,
          steps,
          elapsedSec: res.elapsed_sec,
          preview: msgPreview,
        },
      ]);
    } catch (e: unknown) {
      setMessages((m) => [
        ...m,
        { id: crypto.randomUUID(), role: "assistant", content: `Error: ${(e as Error).message}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#0a0d14]">
      <Navbar />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <StudioSidebar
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
          skills={skills}
          enabledSkills={enabledSkills}
          toggleSkill={(id) => toggleSet(setEnabledSkills, id)}
          plugins={plugins}
          enabledPlugins={enabledPlugins}
          togglePlugin={(id) => toggleSet(setEnabledPlugins, id)}
          mcpServers={mcpServers}
          enabledMcp={enabledMcp}
          toggleMcp={(name) => toggleSet(setEnabledMcp, name)}
          films={films}
          onRefreshMeta={refreshMeta}
          onClearChat={() => setMessages([])}
        />

        {/* Chat Workspace */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {messages.length === 0 ? (
              <div className="mx-auto mt-10 max-w-2xl space-y-6">
                <div className="rounded-2xl border border-white/10 bg-[#0f1420] p-6">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                    <Sparkles className="h-4 w-4" /> Qwen4 Interactive Agent Ready
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-white">
                    What do you want Qwen4 to build or run?
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Active modules: <span className="text-slate-200">{enabledSkills.size} Skills</span> ·{" "}
                    <span className="text-slate-200">{enabledPlugins.size} Plugins</span> ·{" "}
                    <span className="text-slate-200">{enabledMcp.size} MCP Servers</span> · Live Code Preview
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
                    <span className="font-semibold uppercase tracking-wider">
                      {m.role === "user" ? "You" : model}
                    </span>
                    {m.elapsedSec !== undefined && (
                      <span className="font-mono">
                        {(m.steps || []).length} tool calls · {m.elapsedSec}s
                      </span>
                    )}
                  </div>

                  {m.reasoning && (
                    <details className="mb-3 rounded-xl border border-white/10 bg-[#0a0d14] px-3 py-2 text-xs text-slate-400">
                      <summary className="cursor-pointer font-medium text-sky-400">
                        Thinking Trace
                      </summary>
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
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => setPreview({ open: true, ...m.preview! })}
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
                Qwen4 Agent is thinking and running tools...
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="border-t border-white/10 bg-[#0f1420] p-3 sm:p-4">
            <div className="mx-auto max-w-3xl space-y-2">
              {attachedImage && (
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <img
                    src={attachedImage.dataUrl}
                    alt="Preview"
                    className="h-10 rounded-lg border border-white/10"
                  />
                  <span className="truncate">{attachedImage.name}</span>
                  <button
                    onClick={() => setAttachedImage(null)}
                    className="rounded bg-rose-500/15 p-1 text-rose-300"
                  >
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
                  rows={1}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask Qwen4 to build an app, use a skill, call Kaggle MCP, generate voice, or render MP4..."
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
                <button
                  onClick={() => setPreview((v) => ({ ...v, open: !v.open }))}
                  title="Toggle Live Preview Pane"
                  className="rounded-xl border border-white/10 bg-[#0a0d14] p-2.5 text-slate-300 hover:border-emerald-400/50 hover:text-white"
                >
                  <Eye className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </main>

        <PreviewPane
          preview={preview}
          onClose={() => setPreview((v) => ({ ...v, open: false }))}
        />
      </div>
    </div>
  );
}
