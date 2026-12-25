"use client";

import { MessageSquare, Plus, Trash2, Settings2, CheckCircle2, AlertCircle } from "lucide-react";
import type { ChatThread } from "@/types/agent";

interface Props {
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  connected: boolean;
  modelName: string;
  counts: { skills: number; plugins: number; mcp: number };
  onOpenApiConfig: () => void;
}

export function ChatHistorySidebar({
  threads,
  activeThreadId,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  connected,
  modelName,
  counts,
  onOpenApiConfig,
}: Props) {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-white/10 bg-[#0d111a]">
      <div className="border-b border-white/10 p-3">
        <button
          onClick={onNewThread}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Plus className="h-4 w-4" /> New Chat
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        <div className="px-2 py-1 text-xs font-medium uppercase tracking-wider text-slate-500">
          Chat History ({threads.length})
        </div>
        {threads.map((t) => {
          const active = t.id === activeThreadId;
          return (
            <div
              key={t.id}
              onClick={() => onSelectThread(t.id)}
              className={`group flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                active
                  ? "bg-white/10 text-white ring-1 ring-white/15"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{t.title || "New Chat"}</div>
                <div className="text-xs text-slate-500">{t.messages.length} msgs</div>
              </div>
              {threads.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteThread(t.id);
                  }}
                  title="Delete chat"
                  className="rounded p-1 text-slate-500 opacity-0 transition hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Connection Summary Footer */}
      <div className="border-t border-white/10 p-3">
        <button
          onClick={onOpenApiConfig}
          className="w-full rounded-xl border border-white/10 bg-[#121826] p-2.5 text-left transition hover:border-white/20"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              {connected ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
              )}
              <span className="truncate max-w-[130px]">{modelName || "Not Connected"}</span>
            </span>
            <Settings2 className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            {counts.skills} Skills · {counts.plugins} Plugins · {counts.mcp} MCP
          </div>
        </button>
      </div>
    </aside>
  );
}
