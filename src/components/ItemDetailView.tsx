"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Check,
  FileText,
  Folder,
  MessageSquare,
  Plus,
  Shield,
  Wrench,
} from "lucide-react";
import type { CustomToolDef, PluginItem, SkillItem, ToolPermission } from "@/types/agent";

type DetailTab = "overview" | "permissions" | "files";

interface Props {
  kind: "skill" | "plugin";
  skill?: SkillItem;
  plugin?: PluginItem;
  onBack: () => void;
  onToggleInstall: () => void;
  onTryInChat: (promptText: string) => void;
  onUpdateToolPermission?: (toolName: string, perm: ToolPermission) => void;
}

export function ItemDetailView({
  kind,
  skill,
  plugin,
  onBack,
  onToggleInstall,
  onTryInChat,
  onUpdateToolPermission,
}: Props) {
  const [tab, setTab] = useState<DetailTab>("overview");
  const item = kind === "skill" ? skill : plugin;
  const filesMap: Record<string, string> =
    (kind === "skill" ? skill?.files : plugin?.files) ||
    (skill ? { "SKILL.md": skill.instructions } : {});
  const fileNames = Object.keys(filesMap).sort();
  const [selectedFile, setSelectedFile] = useState<string>(fileNames[0] || "");

  if (!item) return null;

  const tools: CustomToolDef[] = plugin?.tools || [];
  const readTools = tools.filter((t) => (t.access || "read") === "read");
  const writeTools = tools.filter((t) => t.access === "write");
  const invokePrefix = kind === "skill" ? `/${item.name} ` : `@${item.id} `;

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Header */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {kind === "skill" ? "Skills" : "Plugins"}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-white">{item.name}</h2>
            <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-slate-300">
              {item.source}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Invoke in chat with{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-emerald-300">
              {invokePrefix.trim()}
            </code>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleInstall}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              item.installed
                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30"
                : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
            }`}
          >
            {item.installed ? (
              <>
                <Check className="h-3.5 w-3.5" /> Added
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" /> Add
              </>
            )}
          </button>
          <button
            onClick={() => onTryInChat(invokePrefix)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <MessageSquare className="h-3.5 w-3.5" /> Try in chat
          </button>
        </div>
      </div>

      {/* Sub-Tabs: Overview | Permissions | Files */}
      <div className="flex items-center gap-6 border-b border-white/10 text-xs font-medium">
        {[
          { id: "overview" as const, label: "Overview" },
          ...(kind === "plugin" ? [{ id: "permissions" as const, label: "Permissions" }] : []),
          { id: "files" as const, label: `Files · ${fileNames.length}` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`border-b-2 pb-2.5 transition ${
              tab === t.id
                ? "border-emerald-400 text-white"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === "overview" && (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-4 md:col-span-2">
            <p className="text-sm leading-relaxed text-slate-300">{item.description}</p>

            {tools.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Exposed Tools ({tools.length})
                </div>
                <div className="space-y-2">
                  {tools.map((t) => (
                    <div
                      key={t.name}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0f1420] px-3.5 py-2.5"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-mono text-xs font-semibold text-white">
                          <Wrench className="h-3.5 w-3.5 text-amber-400" />
                          {t.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">{t.description}</div>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">
                        {t.permission === "off" ? "Disabled" : "Active"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {plugin?.bundledSkills && plugin.bundledSkills.length > 0 && (
              <div className="rounded-xl border border-white/10 bg-[#0f1420] p-3.5">
                <div className="text-xs font-semibold text-slate-300">Bundled Skills</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {plugin.bundledSkills.map((s) => (
                    <span key={s} className="rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-xs text-emerald-300">
                      /{s}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0f1420] p-4 text-xs">
            <div>
              <div className="text-slate-500">Category</div>
              <div className="mt-1 inline-block rounded-md bg-white/10 px-2 py-0.5 text-slate-200">
                {item.category || "Agent Module"}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Version</div>
              <div className="mt-0.5 font-mono text-slate-200">v{item.version || "1.0.0"}</div>
            </div>
            <div>
              <div className="text-slate-500">Source</div>
              <div className="mt-0.5 text-slate-200 capitalize">{item.source}</div>
            </div>
            <div>
              <div className="text-slate-500">Included Files</div>
              <div className="mt-0.5 text-slate-200">{fileNames.length} file(s)</div>
            </div>
          </div>
        </div>
      )}

      {/* PERMISSIONS TAB */}
      {tab === "permissions" && kind === "plugin" && (
        <div className="space-y-5">
          <p className="text-xs text-slate-400">
            Control which tools Qwen4 can invoke automatically when this plugin is enabled.
          </p>
          {[
            { label: "Read-only tools", list: readTools },
            { label: "Write / execute tools", list: writeTools },
          ].map(
            (group) =>
              group.list.length > 0 && (
                <div key={group.label} className="space-y-2">
                  <div className="text-xs font-semibold text-slate-300">{group.label}</div>
                  {group.list.map((t) => (
                    <div
                      key={t.name}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0f1420] px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <Shield className="h-3.5 w-3.5 text-sky-400" />
                          <span className="font-mono">{t.name}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">{t.description}</div>
                      </div>
                      <select
                        value={t.permission || "auto"}
                        onChange={(e) =>
                          onUpdateToolPermission?.(t.name, e.target.value as ToolPermission)
                        }
                        className="rounded-lg border border-white/15 bg-[#0a0d14] px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        <option value="auto">Auto-allow</option>
                        <option value="ask">Needs approval</option>
                        <option value="off">Disabled</option>
                      </select>
                    </div>
                  ))}
                </div>
              )
          )}
        </div>
      )}

      {/* FILES TAB (2-pane File Explorer like Claude Plugins) */}
      {tab === "files" && (
        <div className="grid min-h-[360px] overflow-hidden rounded-2xl border border-white/10 bg-[#0f1420] md:grid-cols-4">
          <div className="border-b border-white/10 bg-[#0d111a] p-2.5 md:border-b-0 md:border-r">
            <div className="mb-2 flex items-center gap-1.5 px-2 text-xs font-semibold text-slate-400">
              <Folder className="h-3.5 w-3.5" /> {item.name}
            </div>
            <div className="space-y-0.5">
              {fileNames.map((fn) => (
                <button
                  key={fn}
                  onClick={() => setSelectedFile(fn)}
                  className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left font-mono text-xs transition ${
                    selectedFile === fn
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{fn}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col md:col-span-3">
            <div className="border-b border-white/10 bg-[#121826] px-4 py-2 font-mono text-xs text-slate-300">
              /{selectedFile || "README.md"}
            </div>
            <pre className="flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">
              {filesMap[selectedFile] || "(No file content)"}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
