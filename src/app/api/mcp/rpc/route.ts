import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

async function mcpRpc(
  url: string,
  headers: Record<string, string>,
  method: string,
  params: Record<string, unknown> = {}
) {
  const hdrs: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...headers,
  };
  const body = {
    jsonrpc: "2.0",
    id: Math.floor(Math.random() * 1_000_000),
    method,
    params,
  };
  const res = await fetch(url, {
    method: "POST",
    headers: hdrs,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`MCP HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  const trimmed = text.trim();
  if (trimmed.startsWith("event:") || trimmed.includes("\ndata:")) {
    for (const line of trimmed.split("\n")) {
      if (line.startsWith("data:")) {
        return JSON.parse(line.slice(5).trim());
      }
    }
  }
  return JSON.parse(trimmed);
}

export async function POST(req: NextRequest) {
  try {
    const { url, token, headers = {}, action, toolName, toolArgs } = await req.json();
    if (!url) return NextResponse.json({ ok: false, error: "Missing MCP server URL" }, { status: 400 });

    const authHeaders: Record<string, string> = { ...headers };
    if (token && !authHeaders.Authorization) {
      authHeaders.Authorization = `Bearer ${token}`;
    }

    if (action === "discover") {
      await mcpRpc(url, authHeaders, "initialize", {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "qwen4-agent-studio", version: "2.0" },
      });
      const listRes = await mcpRpc(url, authHeaders, "tools/list", {});
      const tools = listRes?.result?.tools || [];
      return NextResponse.json({ ok: true, count: tools.length, tools });
    }

    if (action === "call") {
      const callRes = await mcpRpc(url, authHeaders, "tools/call", {
        name: toolName,
        arguments: toolArgs || {},
      });
      return NextResponse.json({ ok: true, result: callRes?.result ?? callRes });
    }

    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
