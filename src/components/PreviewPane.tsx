"use client";

import { useState } from "react";
import { Code2, Eye, ExternalLink, RotateCw, X, Download } from "lucide-react";
import type { PreviewState } from "@/types/agent";

interface Props {
  preview: PreviewState;
  onClose: () => void;
}

export function PreviewPane({ preview, onClose }: Props) {
  const [showCode, setShowCode] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  if (!preview.open) return null;

  const openNewTab = () => {
    if (preview.url) {
      window.open(preview.url, "_blank");
    } else if (preview.html) {
      const blob = new Blob([preview.html], { type: "text/html" });
      window.open(URL.createObjectURL(blob), "_blank");
    }
  };

  const downloadHtml = () => {
    const content = preview.html || "";
    const blob = new Blob([content], { type: "text/html" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${preview.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "preview"}.html`;
    a.click();
  };

  return (
    <section className="flex h-full w-full flex-col border-l border-white/10 bg-[#101521] lg:w-[46%] lg:min-w-[400px]">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#141a28] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
          <span className="truncate text-xs font-semibold text-white">
            {preview.title || "Live Preview"}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={() => setShowCode((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-400/50 hover:text-white"
          >
            {showCode ? <Eye className="h-3.5 w-3.5" /> : <Code2 className="h-3.5 w-3.5" />}
            {showCode ? "Preview" : "Code"}
          </button>
          <button
            onClick={() => setReloadKey((k) => k + 1)}
            title="Reload preview"
            className="rounded-md border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          {preview.html && (
            <button
              onClick={downloadHtml}
              title="Download HTML"
              className="rounded-md border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:border-sky-400/50 hover:text-white"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={openNewTab}
            title="Open in new tab"
            className="rounded-md border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onClose}
            title="Close preview"
            className="rounded-md border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {showCode ? (
        <pre className="flex-1 overflow-auto bg-[#0a0d14] p-4 font-mono text-xs leading-relaxed text-slate-200">
          {preview.html || "(Preview loaded from URL: " + (preview.url || "none") + ")"}
        </pre>
      ) : preview.url ? (
        <iframe
          key={reloadKey}
          src={`${preview.url}?t=${reloadKey}`}
          sandbox="allow-scripts allow-forms allow-modals allow-popups allow-same-origin"
          className="h-full w-full flex-1 bg-white"
        />
      ) : (
        <iframe
          key={reloadKey}
          srcDoc={preview.html}
          sandbox="allow-scripts allow-forms allow-modals allow-popups allow-same-origin"
          className="h-full w-full flex-1 bg-white"
        />
      )}
    </section>
  );
}
