import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import {
  ArrowRight,
  Blocks,
  BookOpen,
  Code2,
  Cpu,
  Eye,
  Film,
  Mic,
  PlugZap,
  Sparkles,
  TerminalSquare,
  Zap,
} from "lucide-react";

const MODULES = [
  {
    icon: Sparkles,
    title: "Agent Skills",
    desc: "Upload .zip skill bundles or author SKILL.md files inline. Pre-loaded with word-motion-films for kinetic MP4 generation.",
    accent: "text-emerald-400 bg-emerald-500/10 ring-emerald-500/25",
  },
  {
    icon: Blocks,
    title: "Modular Plugins",
    desc: "Toggle built-in file, shell, video, and TTS tools — or install custom JSON HTTP/PowerShell plugins in one click.",
    accent: "text-sky-400 bg-sky-500/10 ring-sky-500/25",
  },
  {
    icon: PlugZap,
    title: "Remote MCP Servers",
    desc: "Auto-imports your Kaggle MCP config and connects any Streamable HTTP MCP server with live tool discovery.",
    accent: "text-violet-400 bg-violet-500/10 ring-violet-500/25",
  },
  {
    icon: Code2,
    title: "Live Code Preview",
    desc: "When Qwen4 writes HTML, CSS, JavaScript, or SVG, the split-pane preview renders it live with a Code/Preview toggle.",
    accent: "text-amber-400 bg-amber-500/10 ring-amber-500/25",
  },
  {
    icon: Mic,
    title: "Neural Audio & Vision",
    desc: "Native Qwen4 Vision image inputs paired with Edge TTS tool-calling so Qwen4 can both see images and generate narration.",
    accent: "text-rose-400 bg-rose-500/10 ring-rose-500/25",
  },
  {
    icon: Film,
    title: "MP4 Video Studio",
    desc: "Generate, time, render, and mix 1080p motion-graphics MP4 films with synthesized soundtracks right inside the workspace.",
    accent: "text-teal-400 bg-teal-500/10 ring-teal-500/25",
  },
];

const FLOW_STEPS = [
  {
    step: "01",
    title: "Deploy on Kaggle T4 × 2",
    desc: "Open the Qwen4-35B-A3B Version 5 notebook on Kaggle (GPU T4 × 2 + Internet ON) and click Run All. Copy your Cloudflare /v1 URL & API Key.",
  },
  {
    step: "02",
    title: "Connect in Agent Studio",
    desc: "Paste your Base URL and API Key into the API tab, toggle your Skills, Plugins, and MCP servers, and pick your Reasoning Effort.",
  },
  {
    step: "03",
    title: "Build, Preview & Ship",
    desc: "Ask Qwen4 to code apps with live split-pane preview, call Kaggle MCP tools, generate voice-overs, or render 1080p MP4 videos.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-100">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.14),transparent_60%)]" />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Zap className="h-3.5 w-3.5" />
            Qwen4-35B-A3B · 3B Active MoE · 1M Context · Vision + MTP
          </div>

          <h1 className="mt-6 max-w-3xl text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Turn Kaggle Qwen4 into a{" "}
            <span className="text-emerald-400">
              Complete Interactive Agent
            </span>
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-400">
            A modular Next.js Studio built for your Kaggle-hosted Qwen4-35B-A3B OpenAI endpoint.
            Install Skills, wire up Plugins and remote MCP servers, inspect Vision &amp; Reasoning
            traces, preview generated web apps live, and render narrated MP4 videos — all from one
            clean workspace.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/studio"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
            >
              <TerminalSquare className="h-4 w-4" />
              Launch Agent Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <BookOpen className="h-4 w-4" />
              Setup Flow &amp; Docs
            </Link>
          </div>

          {/* Quick Spec Strip */}
          <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Architecture", value: "35B MoE / 3B Active" },
              { label: "Native Context", value: "1,048,576 Tokens" },
              { label: "Reasoning Modes", value: "off · low · high · xhigh" },
              { label: "Kaggle Hardware", value: "Free GPU T4 × 2" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-xl border border-white/10 bg-[#0f1420]/80 px-4 py-3"
              >
                <div className="text-xs text-slate-400">{s.label}</div>
                <div className="mt-1 text-sm font-semibold text-white">{s.value}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feature Modules */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white">Modular Agent Capabilities</h2>
            <p className="mt-1 text-sm text-slate-400">
              Every capability is isolated as a clean module so you can extend Qwen4 Studio effortlessly.
            </p>
          </div>
          <Link href="/studio" className="text-xs font-medium text-emerald-400 hover:underline">
            Explore all modules in Studio →
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map(({ icon: Icon, title, desc, accent }) => (
            <div
              key={title}
              className="rounded-2xl border border-white/10 bg-[#0f1420] p-5 transition hover:border-white/20"
            >
              <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3-Step Flow */}
      <section className="border-t border-white/10 bg-[#0d111a]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold text-white">3-Step Deployment Flow</h2>
          <p className="mt-1 text-sm text-slate-400">
            From zero to a live, tool-calling Qwen4 agent in minutes.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {FLOW_STEPS.map((st) => (
              <div
                key={st.step}
                className="rounded-2xl border border-white/10 bg-[#121826] p-5"
              >
                <div className="font-mono text-xs font-bold text-emerald-400">STEP {st.step}</div>
                <h3 className="mt-2 text-base font-semibold text-white">{st.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{st.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
