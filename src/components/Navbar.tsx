"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cpu, BookOpen, Home, TerminalSquare } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const links = [
    { href: "/", label: "Overview", icon: Home },
    { href: "/studio", label: "Agent Studio", icon: TerminalSquare },
    { href: "/docs", label: "Flow & Docs", icon: BookOpen },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0d111a]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-white">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Cpu className="h-4 w-4" />
          </span>
          <span>Qwen4 Studio</span>
          <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-400 sm:inline-block">
            35B-A3B · Kaggle GPU
          </span>
        </Link>

        <nav className="flex items-center gap-1">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-white/10 text-white ring-1 ring-white/15"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
