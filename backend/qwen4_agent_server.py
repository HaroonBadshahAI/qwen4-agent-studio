"""
Qwen4-35B-A3B Interactive Agent Studio Server
Turns your Kaggle Qwen4 OpenAI-compatible API into a complete interactive agent with:
  - Skills (auto-discovered SKILL.md folders + .zip upload, pre-loaded with word-motion-films)
  - Plugins & Built-in Tools (shell, files, skill reader, MP4 video renderer)
  - Remote MCP Servers (Streamable HTTP MCP discovery & tool execution, auto-imports Kaggle MCP)
  - Multi-turn Tool-Calling Agent Loop + Vision + Reasoning Effort control
"""
import io
import json
import mimetypes
import os
import subprocess
import sys
import time
import urllib.parse
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import requests

WORKSPACE = Path(os.environ.get("QWEN4_WORKSPACE", Path(__file__).resolve().parent.parent)).resolve()
SKILLS_DIR = WORKSPACE / "skills"
PLUGINS_DIR = WORKSPACE / "plugins"
FILMS_DIR = WORKSPACE / "films"
MCP_STATE_FILE = WORKSPACE / "qwen4_mcp_servers.json"
GLOBAL_MCP_CONFIG = Path.home() / ".gemini" / "config" / "mcp_config.json"

SKILLS_DIR.mkdir(parents=True, exist_ok=True)
PLUGINS_DIR.mkdir(parents=True, exist_ok=True)
FILMS_DIR.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------------------
# Skills Discovery
# ---------------------------------------------------------------------------
def discover_skills():
    skills = []
    for md in sorted(SKILLS_DIR.rglob("SKILL.md")):
        # Avoid deep duplicates
        rel = md.relative_to(SKILLS_DIR)
        text = md.read_text(encoding="utf-8", errors="ignore")
        name = md.parent.name
        desc = ""
        if text.startswith("---"):
            parts = text.split("---", 2)
            if len(parts) >= 3:
                for line in parts[1].splitlines():
                    if line.startswith("name:"):
                        name = line.split(":", 1)[1].strip().strip('"').strip("'")
                    elif line.startswith("description:"):
                        desc = line.split(":", 1)[1].strip().strip('"').strip("'")
        skills.append({
            "id": name,
            "name": name,
            "description": desc[:260],
            "path": str(md),
            "dir": str(md.parent),
            "rel": str(rel),
        })
    return skills

# ---------------------------------------------------------------------------
# Plugins Discovery
# ---------------------------------------------------------------------------
BUILTIN_PLUGINS = [
    {
        "id": "workspace_tools",
        "name": "Workspace File & Shell Tools",
        "description": "Lets Qwen4 read/write/list workspace files and run shell commands.",
        "enabled_default": True,
    },
    {
        "id": "skill_loader",
        "name": "Agent Skills Loader",
        "description": "Lets Qwen4 inspect installed SKILL.md files and reference docs on demand.",
        "enabled_default": True,
    },
    {
        "id": "word_motion_renderer",
        "name": "Word-Motion MP4 Video Renderer",
        "description": "Lets Qwen4 scaffold, time, check, render, and mix MP4 motion-graphics videos.",
        "enabled_default": True,
    },
    {
        "id": "audio_tts",
        "name": "Neural Voice & Audio Generator (Edge TTS)",
        "description": "Gives Qwen4 text-to-speech voice-over generation (.mp3/.wav) for chat and video narration.",
        "enabled_default": True,
    },
    {
        "id": "live_preview",
        "name": "Live Code & App Preview",
        "description": "Lets Qwen4 generate HTML/CSS/JS/SVG apps and render them live in the Studio Preview Pane.",
        "enabled_default": True,
    },
]

def discover_plugins():
    items = list(BUILTIN_PLUGINS)
    for pf in sorted(PLUGINS_DIR.glob("*.json")):
        try:
            data = json.loads(pf.read_text(encoding="utf-8"))
            items.append({
                "id": data.get("id", pf.stem),
                "name": data.get("name", pf.stem),
                "description": data.get("description", "Custom workspace plugin"),
                "enabled_default": True,
                "custom_file": str(pf),
                "tools": data.get("tools", []),
            })
        except Exception:
            pass
    return items

# ---------------------------------------------------------------------------
# MCP Servers (Streamable HTTP)
# ---------------------------------------------------------------------------
MCP_TOOL_CACHE = {}

def load_mcp_servers():
    servers = {}
    if GLOBAL_MCP_CONFIG.is_file():
        try:
            cfg = json.loads(GLOBAL_MCP_CONFIG.read_text(encoding="utf-8"))
            for name, entry in cfg.get("mcpServers", {}).items():
                url = entry.get("serverUrl") or entry.get("url")
                if url:
                    servers[name] = {
                        "name": name,
                        "url": url,
                        "headers": entry.get("headers", {}),
                        "source": "global",
                        "enabled": name == "kaggle",
                    }
        except Exception:
            pass
    if MCP_STATE_FILE.is_file():
        try:
            saved = json.loads(MCP_STATE_FILE.read_text(encoding="utf-8"))
            for name, entry in saved.items():
                servers[name] = entry
        except Exception:
            pass
    return servers

def save_mcp_servers(servers):
    MCP_STATE_FILE.write_text(json.dumps(servers, indent=2), encoding="utf-8")

def mcp_rpc(url, headers, method, params=None):
    hdrs = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    hdrs.update(headers or {})
    body = {"jsonrpc": "2.0", "id": int(time.time() * 1000) % 1000000, "method": method, "params": params or {}}
    r = requests.post(url, headers=hdrs, json=body, timeout=30)
    r.raise_for_status()
    txt = r.text.strip()
    if txt.startswith("event:") or "\ndata:" in txt:
        for line in txt.splitlines():
            if line.startswith("data:"):
                return json.loads(line[5:].strip())
    return r.json()

def discover_mcp_tools(server_name, server_cfg):
    try:
        mcp_rpc(server_cfg["url"], server_cfg.get("headers"), "initialize", {
            "protocolVersion": "2025-03-26",
            "capabilities": {},
            "clientInfo": {"name": "qwen4-agent-studio", "version": "1.0"},
        })
        res = mcp_rpc(server_cfg["url"], server_cfg.get("headers"), "tools/list", {})
        tools = res.get("result", {}).get("tools", [])
        MCP_TOOL_CACHE[server_name] = tools
        return {"ok": True, "count": len(tools), "tools": [t["name"] for t in tools[:30]]}
    except Exception as e:
        return {"ok": False, "error": str(e), "count": 0, "tools": []}

# ---------------------------------------------------------------------------
# Tool Definitions & Execution for Qwen4
# ---------------------------------------------------------------------------
def build_openai_tools(enabled_plugins, enabled_mcp_servers):
    tools = []
    if "workspace_tools" in enabled_plugins:
        tools.extend([
            {
                "type": "function",
                "function": {
                    "name": "list_files",
                    "description": "List files in a directory inside the workspace.",
                    "parameters": {
                        "type": "object",
                        "properties": {"path": {"type": "string", "description": "Relative path from workspace root (default '.')"}},
                    },
                },
            },
            {
                "type": "function",
                "function": {
                    "name": "read_file",
                    "description": "Read a text file inside the workspace.",
                    "parameters": {
                        "type": "object",
                        "properties": {"path": {"type": "string", "description": "Relative or absolute path"}},
                        "required": ["path"],
                    },
                },
            },
            {
                "type": "function",
                "function": {
                    "name": "write_file",
                    "description": "Write content to a file inside the workspace.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "path": {"type": "string"},
                            "content": {"type": "string"},
                        },
                        "required": ["path", "content"],
                    },
                },
            },
            {
                "type": "function",
                "function": {
                    "name": "run_command",
                    "description": "Run a PowerShell command in the workspace and return stdout/stderr.",
                    "parameters": {
                        "type": "object",
                        "properties": {"command": {"type": "string"}},
                        "required": ["command"],
                    },
                },
            },
        ])

    if "skill_loader" in enabled_plugins:
        tools.append({
            "type": "function",
            "function": {
                "name": "read_skill",
                "description": "Read an installed skill's SKILL.md or one of its reference files.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "skill_name": {"type": "string"},
                        "subpath": {"type": "string", "description": "Optional subpath like 'references/engine-api.md' (default SKILL.md)"},
                    },
                    "required": ["skill_name"],
                },
            },
        })

    if "word_motion_renderer" in enabled_plugins:
        tools.append({
            "type": "function",
            "function": {
                "name": "render_motion_film",
                "description": "Run voice timing, check.py, render.py video, and sound.py on a word-motion-films folder to produce an MP4.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "film_name": {"type": "string", "description": "Folder name inside films/ (e.g. 'qwen4-promo')"},
                        "draft": {"type": "boolean", "description": "Use fast --draft render (default true)"},
                    },
                    "required": ["film_name"],
                },
            },
        })

    if "audio_tts" in enabled_plugins:
        tools.append({
            "type": "function",
            "function": {
                "name": "generate_speech",
                "description": "Generate natural neural speech/voice-over audio (.mp3 or .wav) from text using Edge TTS.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "text": {"type": "string", "description": "Text to speak"},
                        "output_path": {"type": "string", "description": "Output path inside workspace, e.g. 'films/my-film/line0.wav' or 'audio/voice.mp3'"},
                        "voice": {"type": "string", "description": "Voice ID (default 'en-US-AndrewMultilingualNeural'; also 'en-US-AvaMultilingualNeural', 'en-GB-RyanNeural', 'en-US-GuyNeural')"},
                    },
                    "required": ["text", "output_path"],
                },
            },
        })

    if "live_preview" in enabled_plugins:
        tools.append({
            "type": "function",
            "function": {
                "name": "preview_code",
                "description": "Save a self-contained HTML/CSS/JS/SVG app or visual and open it immediately in the Studio Live Preview pane.",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string", "description": "Short title for the preview"},
                        "filename": {"type": "string", "description": "Filename inside previews/, e.g. 'dashboard.html'"},
                        "html": {"type": "string", "description": "Complete HTML document (or SVG) to preview live"},
                    },
                    "required": ["html"],
                },
            },
        })

    # Attach custom JSON plugins
    for pf in sorted(PLUGINS_DIR.glob("*.json")):
        try:
            pdata = json.loads(pf.read_text(encoding="utf-8"))
            pid = pdata.get("id", pf.stem)
            if pid not in enabled_plugins:
                continue
            for pt in pdata.get("tools", []):
                tools.append({
                    "type": "function",
                    "function": {
                        "name": f"plugin__{pid}__{pt['name']}",
                        "description": f"[Plugin:{pid}] {pt.get('description', '')}",
                        "parameters": pt.get("parameters", {"type": "object", "properties": {}}),
                    },
                })
        except Exception:
            pass

    # Attach MCP tools (limit to 16 per server to keep prompt compact & fast)
    all_mcp = load_mcp_servers()
    for srv_name in enabled_mcp_servers:
        if srv_name not in all_mcp:
            continue
        if srv_name not in MCP_TOOL_CACHE:
            discover_mcp_tools(srv_name, all_mcp[srv_name])
        for mt in MCP_TOOL_CACHE.get(srv_name, [])[:16]:
            tools.append({
                "type": "function",
                "function": {
                    "name": f"mcp__{srv_name}__{mt['name']}",
                    "description": f"[MCP:{srv_name}] {mt.get('description', '')[:200]}",
                    "parameters": mt.get("inputSchema", {"type": "object", "properties": {}}),
                },
            })
    return tools

def safe_path(p_str):
    p = Path(p_str)
    if not p.is_absolute():
        p = WORKSPACE / p
    return p.resolve()

def execute_tool(name, args):
    try:
        if name == "list_files":
            target = safe_path(args.get("path", "."))
            items = [f"{'[D]' if x.is_dir() else '[F]'} {x.name}" for x in sorted(target.iterdir())[:100]]
            return "\n".join(items) or "(empty)"
        if name == "read_file":
            p = safe_path(args["path"])
            return p.read_text(encoding="utf-8", errors="ignore")[:12000]
        if name == "write_file":
            p = safe_path(args["path"])
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(args["content"], encoding="utf-8")
            return f"Wrote {len(args['content'])} bytes to {p}"
        if name == "run_command":
            res = subprocess.run(
                ["powershell", "-NoProfile", "-Command", args["command"]],
                cwd=str(WORKSPACE),
                capture_output=True,
                text=True,
                timeout=180,
            )
            out = (res.stdout or "") + ("\nSTDERR:\n" + res.stderr if res.stderr else "")
            return f"Exit {res.returncode}:\n{out[:8000]}"
        if name == "read_skill":
            sk_name = args["skill_name"]
            sub = args.get("subpath") or "SKILL.md"
            for sk in discover_skills():
                if sk["id"] == sk_name or sk["name"] == sk_name:
                    target = Path(sk["dir"]) / sub
                    if target.is_file():
                        return target.read_text(encoding="utf-8", errors="ignore")[:12000]
                    return f"Subpath not found: {sub}"
            return f"Skill not found: {sk_name}"
        if name == "render_motion_film":
            film_dir = FILMS_DIR / args["film_name"]
            scripts_dir = SKILLS_DIR / "word-motion-films" / "word-motion-films" / "scripts"
            draft_flag = ["--draft"] if args.get("draft", True) else []
            logs = []
            for step_cmd in [
                [sys.executable, str(scripts_dir / "voice.py"), str(film_dir)],
                [sys.executable, str(scripts_dir / "render.py"), str(film_dir), "video"] + draft_flag,
                [sys.executable, str(scripts_dir / "sound.py"), str(film_dir)],
            ]:
                r = subprocess.run(step_cmd, capture_output=True, text=True, timeout=300)
                logs.append(f"$ {' '.join(step_cmd[-3:])} -> exit {r.returncode}\n{(r.stdout + r.stderr)[-1500:]}")
                if r.returncode != 0:
                    return "\n".join(logs)
            mp4 = film_dir / "film.mp4"
            return "\n".join(logs) + f"\nSUCCESS! Rendered MP4: /films/{args['film_name']}/film.mp4 ({mp4.stat().st_size / 1024**2:.2f} MB)"
        if name == "generate_speech":
            import asyncio
            import edge_tts
            out_p = safe_path(args["output_path"])
            out_p.parent.mkdir(parents=True, exist_ok=True)
            voice = args.get("voice") or "en-US-AndrewMultilingualNeural"
            tmp_mp3 = out_p if out_p.suffix.lower() == ".mp3" else out_p.with_suffix(".tmp.mp3")
            asyncio.run(edge_tts.Communicate(args["text"], voice).save(str(tmp_mp3)))
            if out_p.suffix.lower() != ".mp3":
                subprocess.run(
                    ["ffmpeg", "-v", "error", "-y", "-i", str(tmp_mp3), "-ac", "1", "-ar", "24000", str(out_p)],
                    check=True,
                )
                tmp_mp3.unlink(missing_ok=True)
            return f"Generated speech audio: {out_p} ({out_p.stat().st_size / 1024:.1f} KB, voice={voice})"
        if name == "preview_code":
            prev_dir = WORKSPACE / "previews"
            prev_dir.mkdir(parents=True, exist_ok=True)
            fname = (args.get("filename") or f"preview_{int(time.time())}.html").strip().lstrip("/\\")
            if not fname.endswith(".html") and not fname.endswith(".svg"):
                fname += ".html"
            out_p = (prev_dir / fname).resolve()
            out_p.write_text(args["html"], encoding="utf-8")
            return json.dumps({
                "preview_url": f"/previews/{fname}",
                "title": args.get("title") or fname,
                "bytes": len(args["html"]),
            })
        if name.startswith("plugin__"):
            _, pid, tname = name.split("__", 2)
            for pf in PLUGINS_DIR.glob("*.json"):
                pdata = json.loads(pf.read_text(encoding="utf-8"))
                if pdata.get("id", pf.stem) != pid:
                    continue
                for pt in pdata.get("tools", []):
                    if pt["name"] != tname:
                        continue
                    if pt.get("type") == "http":
                        url = pt["url"].format(**args)
                        method = pt.get("method", "GET").upper()
                        r = requests.request(method, url, headers=pt.get("headers", {}), json=args if method != "GET" else None, timeout=30)
                        return f"HTTP {r.status_code}:\n{r.text[:6000]}"
                    if pt.get("type") == "command":
                        cmd_str = pt["command"].format(**args)
                        r = subprocess.run(["powershell", "-NoProfile", "-Command", cmd_str], cwd=str(WORKSPACE), capture_output=True, text=True, timeout=120)
                        return f"Exit {r.returncode}:\n{(r.stdout + r.stderr)[:6000]}"
            return f"Plugin tool not found: {name}"
        if name.startswith("mcp__"):
            _, srv_name, tool_name = name.split("__", 2)
            srv = load_mcp_servers().get(srv_name)
            if not srv:
                return f"MCP server not found: {srv_name}"
            res = mcp_rpc(srv["url"], srv.get("headers"), "tools/call", {"name": tool_name, "arguments": args})
            return json.dumps(res.get("result", res), indent=2)[:8000]
        return f"Unknown tool: {name}"
    except Exception as e:
        return f"Tool error ({name}): {e}"

# ---------------------------------------------------------------------------
# HTTP Handler
# ---------------------------------------------------------------------------
class AgentHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _json(self, data, status=200):
        raw = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(raw)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        if path == "/":
            path = "/qwen4-ui.html"
        if path == "/api/skills":
            return self._json({"skills": discover_skills()})
        if path == "/api/plugins":
            return self._json({"plugins": discover_plugins()})
        if path == "/api/mcp":
            servers = load_mcp_servers()
            out = []
            for name, cfg in servers.items():
                out.append({
                    "name": name,
                    "url": cfg["url"],
                    "enabled": cfg.get("enabled", False),
                    "source": cfg.get("source", "custom"),
                    "cached_tools": len(MCP_TOOL_CACHE.get(name, [])),
                })
            return self._json({"servers": out})
        if path == "/api/films":
            films = []
            for mp4 in sorted(FILMS_DIR.rglob("film.mp4")):
                rel = mp4.relative_to(FILMS_DIR).as_posix()
                films.append({
                    "name": mp4.parent.name,
                    "url": f"/films/{rel}",
                    "size_mb": round(mp4.stat().st_size / 1024**2, 2),
                })
            return self._json({"films": films})

        # Serve static files from workspace
        fs_path = (WORKSPACE / path.lstrip("/")).resolve()
        if str(fs_path).startswith(str(WORKSPACE)) and fs_path.is_file():
            ctype, _ = mimetypes.guess_type(str(fs_path))
            data = fs_path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", ctype or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Accept-Ranges", "bytes")
            self.end_headers()
            self.wfile.write(data)
            return
        self.send_error(404, "Not Found")

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length)
        path = urllib.parse.urlparse(self.path).path

        if path == "/api/skills/upload":
            try:
                zf = zipfile.ZipFile(io.BytesIO(body))
                zf.extractall(SKILLS_DIR)
                return self._json({"ok": True, "skills": discover_skills()})
            except Exception as e:
                return self._json({"ok": False, "error": str(e)}, 400)

        if path == "/api/plugins/upload":
            try:
                pdata = json.loads(body.decode("utf-8"))
                pid = (pdata.get("id") or pdata.get("name") or f"plugin_{int(time.time())}").strip().replace(" ", "_").lower()
                pdata["id"] = pid
                (PLUGINS_DIR / f"{pid}.json").write_text(json.dumps(pdata, indent=2), encoding="utf-8")
                return self._json({"ok": True, "plugins": discover_plugins()})
            except Exception as e:
                return self._json({"ok": False, "error": str(e)}, 400)

        data = json.loads(body.decode("utf-8")) if body else {}

        if path == "/api/skills/create":
            try:
                sname = data["name"].strip().replace(" ", "-").lower()
                sdir = SKILLS_DIR / sname
                sdir.mkdir(parents=True, exist_ok=True)
                content = data.get("content") or f"---\nname: {sname}\ndescription: {data.get('description', '')}\n---\n\n# {sname}\n\n{data.get('instructions', '')}\n"
                (sdir / "SKILL.md").write_text(content, encoding="utf-8")
                return self._json({"ok": True, "skills": discover_skills()})
            except Exception as e:
                return self._json({"ok": False, "error": str(e)}, 400)

        if path == "/api/skills/delete":
            import shutil
            sid = data.get("id", "")
            for sk in discover_skills():
                if sk["id"] == sid:
                    shutil.rmtree(sk["dir"], ignore_errors=True)
                    return self._json({"ok": True, "skills": discover_skills()})
            return self._json({"ok": False, "error": "Skill not found"}, 404)

        if path == "/api/plugins/create":
            try:
                pid = data["name"].strip().replace(" ", "_").lower()
                tname = data["tool_name"].strip().replace(" ", "_").lower()
                ptype = data.get("type", "command")
                tool_def = {
                    "name": tname,
                    "description": data.get("description", f"Custom {ptype} tool"),
                    "type": ptype,
                    "parameters": {"type": "object", "properties": {"input": {"type": "string", "description": "Input value"}}},
                }
                if ptype == "http":
                    tool_def["url"] = data["target"].strip()
                    tool_def["method"] = data.get("method", "GET").upper()
                else:
                    tool_def["command"] = data["target"].strip()
                pdata = {"id": pid, "name": data["name"].strip(), "description": data.get("description", ""), "tools": [tool_def]}
                (PLUGINS_DIR / f"{pid}.json").write_text(json.dumps(pdata, indent=2), encoding="utf-8")
                return self._json({"ok": True, "plugins": discover_plugins()})
            except Exception as e:
                return self._json({"ok": False, "error": str(e)}, 400)

        if path == "/api/plugins/delete":
            pid = data.get("id", "")
            pf = PLUGINS_DIR / f"{pid}.json"
            if pf.is_file():
                pf.unlink()
                return self._json({"ok": True, "plugins": discover_plugins()})
            return self._json({"ok": False, "error": "Custom plugin not found"}, 404)

        if path == "/api/mcp/delete":
            servers = load_mcp_servers()
            name = data.get("name", "")
            if name in servers:
                del servers[name]
                save_mcp_servers(servers)
                MCP_TOOL_CACHE.pop(name, None)
                return self._json({"ok": True})
            return self._json({"ok": False, "error": "MCP server not found"}, 404)

        if path == "/api/mcp/add":
            servers = load_mcp_servers()
            name = data["name"].strip()
            headers = {}
            if data.get("token"):
                headers["Authorization"] = f"Bearer {data['token'].strip()}"
            servers[name] = {"name": name, "url": data["url"].strip(), "headers": headers, "enabled": True, "source": "custom"}
            save_mcp_servers(servers)
            disc = discover_mcp_tools(name, servers[name])
            return self._json({"ok": True, "discovery": disc})

        if path == "/api/mcp/discover":
            servers = load_mcp_servers()
            name = data["name"]
            if name not in servers:
                return self._json({"ok": False, "error": "Unknown server"}, 404)
            return self._json(discover_mcp_tools(name, servers[name]))

        if path == "/api/agent/chat":
            base_url = data["base_url"].rstrip("/")
            api_key = data.get("api_key", "")
            model = data.get("model", "Qwen4-35B-A3B")
            messages = list(data.get("messages", []))
            effort = data.get("reasoning_effort", "low")
            max_tokens = int(data.get("max_tokens", 2048))
            temp = float(data.get("temperature", 0.7))
            enabled_skills = data.get("enabled_skills", [])
            enabled_plugins = data.get("enabled_plugins", [])
            enabled_mcp = data.get("enabled_mcp", [])

            # Inject active skills summary into system message
            all_skills = {s["id"]: s for s in discover_skills()}
            skill_lines = [f"- {sid}: {all_skills[sid]['description']}" for sid in enabled_skills if sid in all_skills]
            if skill_lines:
                sys_addon = (
                    "You are Qwen4 Interactive Agent with access to local tools, plugins, MCP servers, and installed skills.\n"
                    "Enabled Skills (call read_skill(skill_name) before using a skill):\n" + "\n".join(skill_lines)
                )
                if messages and messages[0].get("role") == "system":
                    messages[0]["content"] = sys_addon + "\n\n" + messages[0]["content"]
                else:
                    messages.insert(0, {"role": "system", "content": sys_addon})

            tools = build_openai_tools(enabled_plugins, enabled_mcp)
            hdrs = {"Content-Type": "application/json"}
            if api_key:
                hdrs["Authorization"] = f"Bearer {api_key}"

            steps = []
            is_thinking = effort != "off"
            t0 = time.time()
            final_msg = {"content": "", "reasoning_content": ""}

            try:
                for step_i in range(10):
                    payload = {
                        "model": model,
                        "messages": messages,
                        "max_tokens": max_tokens,
                        "temperature": temp,
                        "top_p": 0.95 if is_thinking else 0.80,
                        "top_k": 20,
                        "presence_penalty": 0.0 if is_thinking else 1.5,
                        "chat_template_kwargs": {"reasoning_effort": effort, "preserve_thinking": is_thinking},
                        "stream": False,
                    }
                    if tools:
                        payload["tools"] = tools
                        payload["tool_choice"] = "auto"

                    resp = requests.post(f"{base_url}/chat/completions", headers=hdrs, json=payload, timeout=300)
                    if not resp.ok:
                        return self._json({"ok": False, "error": f"LLM HTTP {resp.status_code}: {resp.text[:400]}"}, 502)
                    j = resp.json()
                    msg = j["choices"][0]["message"]
                    final_msg = msg
                    tool_calls = msg.get("tool_calls") or []
                    if not tool_calls:
                        break
                    messages.append(msg)
                    for tc in tool_calls:
                        fn = tc["function"]["name"]
                        raw_args = tc["function"].get("arguments", "{}")
                        try:
                            parsed_args = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
                        except Exception:
                            parsed_args = {}
                        result = execute_tool(fn, parsed_args)
                        steps.append({"tool": fn, "args": parsed_args, "result": result[:2000]})
                        messages.append({
                            "role": "tool",
                            "tool_call_id": tc["id"],
                            "name": fn,
                            "content": result,
                        })

                return self._json({
                    "ok": True,
                    "content": final_msg.get("content", ""),
                    "reasoning": final_msg.get("reasoning_content") or final_msg.get("reasoning") or "",
                    "steps": steps,
                    "elapsed_sec": round(time.time() - t0, 2),
                })
            except Exception as e:
                return self._json({"ok": False, "error": str(e), "steps": steps}, 500)

        self.send_error(404, "Not Found")

if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    srv = ThreadingHTTPServer(("127.0.0.1", port), AgentHandler)
    print(f"Qwen4 Interactive Agent Studio running at http://127.0.0.1:{port}/qwen4-ui.html", flush=True)
    srv.serve_forever()

