import { NextRequest, NextResponse } from "next/server";
import { exec } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";

export const runtime = "nodejs";
export const maxDuration = 30;

const execAsync = promisify(exec);
const SANDBOX_ROOT = path.join(os.tmpdir(), "qwen4-studio-sandbox");

async function ensureSandbox(files?: Record<string, string>) {
  await fs.mkdir(SANDBOX_ROOT, { recursive: true });
  if (files) {
    for (const [rel, content] of Object.entries(files)) {
      const safeRel = rel.replace(/^[/\\]+/, "").replace(/\.\./g, "");
      if (!safeRel) continue;
      const full = path.join(SANDBOX_ROOT, safeRel);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, content, "utf8");
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const { command, files, timeoutMs = 15000 } = await req.json();
    if (!command || typeof command !== "string") {
      return NextResponse.json({ ok: false, error: "Missing command" }, { status: 400 });
    }
    await ensureSandbox(files);

    const isWin = process.platform === "win32";
    const shell = isWin ? "powershell.exe" : "/bin/sh";

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: SANDBOX_ROOT,
        shell,
        timeout: Math.min(Number(timeoutMs) || 15000, 25000),
        maxBuffer: 1024 * 1024,
      });
      return NextResponse.json({
        ok: true,
        exitCode: 0,
        stdout: stdout.slice(0, 12000),
        stderr: stderr.slice(0, 6000),
        cwd: SANDBOX_ROOT,
      });
    } catch (err: unknown) {
      const e = err as { code?: number; stdout?: string; stderr?: string; message?: string };
      return NextResponse.json({
        ok: true,
        exitCode: typeof e.code === "number" ? e.code : 1,
        stdout: (e.stdout || "").slice(0, 12000),
        stderr: ((e.stderr || "") || e.message || "Command failed").slice(0, 6000),
        cwd: SANDBOX_ROOT,
      });
    }
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
