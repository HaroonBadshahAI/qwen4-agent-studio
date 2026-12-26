"use client";

import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import type { ToastItem } from "@/types/agent";

interface Props {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: Props) {
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-xl backdrop-blur-md ${
            t.kind === "success"
              ? "border-emerald-500/35 bg-[#0e1b16]/95 text-emerald-200"
              : t.kind === "error"
              ? "border-rose-500/35 bg-[#1f1014]/95 text-rose-200"
              : "border-sky-500/35 bg-[#0f1726]/95 text-sky-200"
          }`}
        >
          {t.kind === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : t.kind === "error" ? (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white">{t.title}</div>
            {t.detail && <div className="mt-0.5 text-xs opacity-85 break-words">{t.detail}</div>}
          </div>
          <button
            onClick={() => onDismiss(t.id)}
            className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
