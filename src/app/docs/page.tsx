import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { ArrowRight, CheckCircle2, Cpu, Layers, PlugZap, Terminal } from "lucide-react";

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-100">
      <Navbar />

      <main className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6">
        <div className="border-b border-white/10 pb-6">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Architecture &amp; Usage Guide
          </div>
          <h1 className="mt-2 text-3xl font-bold text-white">Qwen4 Agent Studio — Flow &amp; Docs</h1>
          <p className="mt-2 text-sm text-slate-400">
            Everything you need to deploy Qwen4-35B-A3B on Kaggle GPU T4 × 2 and drive it as a
            complete modular agent with Skills, Plugins, MCP servers, Audio TTS, MP4 Video, and
            Live Code Preview.
          </p>
        </div>

        {/* Architecture Flow */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Layers className="h-5 w-5 text-emerald-400" /> System Flow
          </h2>
          <div className="rounded-2xl border border-white/10 bg-[#0f1420] p-5 font-mono text-xs leading-relaxed text-slate-300 overflow-x-auto">
{`[Kaggle GPU T4 x2]  llama-server (Qwen4-35B-A3B + Vision mmproj + MTP + FlashAttn + Jinja)
        │
        ▼  Cloudflare Quick Tunnel (HTTPS + Bearer API Key)
[Local Agent Backend]  qwen4_agent_server.py (127.0.0.1:8765)
        ├── Skills   (skills/*/SKILL.md, e.g. word-motion-films + .zip upload)
        ├── Plugins  (Files, Shell, Edge TTS Audio, MP4 Renderer, Live Preview, Custom JSON)
        └── MCP      (Streamable HTTP MCP client: Kaggle MCP + custom remote servers)
        │
        ▼  Next.js Proxy (/api/*, /films/*, /previews/*)
[Next.js Studio UI]  http://localhost:3000/studio  (Chat + Modules + Live Preview Pane)`}
          </div>
        </section>

        {/* Step by Step */}
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Cpu className="h-5 w-5 text-sky-400" /> 1. Launch Qwen4 on Kaggle
          </h2>
          <ol className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0f1420] p-5 text-sm text-slate-300">
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Open your Kaggle notebook (<strong>Version 5</strong>) with{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">GPU T4 x2</code> and{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">Internet: On</code>.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Click <strong>Run All</strong>. Cell 5 prints your{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">OpenAI Base URL</code>{" "}
                (ending in <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">/v1</code>)
                and <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">API Key</code>.
              </span>
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>
                Paste both into the <strong>API</strong> tab inside{" "}
                <Link href="/studio" className="text-emerald-400 underline">
                  Agent Studio
                </Link>{" "}
                and click <strong>Test API</strong>.
              </span>
            </li>
          </ol>
        </section>

        {/* Installing Skills, Plugins, MCP */}
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <PlugZap className="h-5 w-5 text-violet-400" /> 2. Installing Skills, Plugins &amp; MCP
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <h3 className="text-sm font-semibold text-white">Skills</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Open the <strong>Skills</strong> tab to upload any <code>.zip</code> skill containing
                a <code>SKILL.md</code> or create one inline. Qwen4 reads enabled skills on demand via{" "}
                <code>read_skill</code>.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <h3 className="text-sm font-semibold text-white">Plugins</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Toggle built-in tools (Files/Shell, Edge TTS Audio, MP4 Renderer, Live Preview) or
                upload a custom <code>.json</code> HTTP/PowerShell tool plugin.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0f1420] p-4">
              <h3 className="text-sm font-semibold text-white">MCP Servers</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Add any Streamable HTTP MCP endpoint (like <code>https://www.kaggle.com/mcp</code>)
                with a Bearer token, click <strong>Sync Tools</strong>, and Qwen4 can call those MCP
                tools directly.
              </p>
            </div>
          </div>
        </section>

        {/* Recommended Qwen4 Sampling */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Terminal className="h-5 w-5 text-amber-400" /> 3. Qwen4-35B-A3B Recommended Sampling
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0f1420]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">reasoning_effort</th>
                  <th className="px-4 py-3">temperature</th>
                  <th className="px-4 py-3">top_p</th>
                  <th className="px-4 py-3">presence_penalty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200 font-mono">
                <tr>
                  <td className="px-4 py-3 font-sans font-medium">Fast Non-Thinking</td>
                  <td className="px-4 py-3 text-emerald-400">&quot;off&quot;</td>
                  <td className="px-4 py-3">0.7</td>
                  <td className="px-4 py-3">0.80</td>
                  <td className="px-4 py-3">1.5</td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-sans font-medium">Thinking / Agentic</td>
                  <td className="px-4 py-3 text-sky-400">&quot;low&quot; | &quot;high&quot; | &quot;xhigh&quot;</td>
                  <td className="px-4 py-3">1.0</td>
                  <td className="px-4 py-3">0.95</td>
                  <td className="px-4 py-3">0.0</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div className="pt-2">
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Open Qwen4 Agent Studio <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
    </div>
  );
}
