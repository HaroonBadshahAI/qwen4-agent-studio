import JSZip from "jszip";
import type { CustomToolDef, McpServerItem, PluginItem, SkillItem } from "@/types/agent";

export function parseSkillMarkdown(raw: string, fallbackName: string): { name: string; description: string } {
  let name = fallbackName;
  let description = "";
  const trimmed = raw.trim();
  if (trimmed.startsWith("---")) {
    const parts = trimmed.split("---");
    if (parts.length >= 3) {
      const fm = parts[1];
      const nameMatch = fm.match(/^name:\s*(.+)$/m);
      if (nameMatch) name = nameMatch[1].trim().replace(/^["']|["']$/g, "");
      const descMatch = fm.match(/^description:\s*([>-]?)\s*([\s\S]*?)(?=\n[a-zA-Z_-]+:|\s*$)/m);
      if (descMatch) {
        description = descMatch[2].replace(/\s+/g, " ").trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  if (!description) {
    const firstLine = trimmed.replace(/^---[\s\S]*?---/, "").trim().split("\n").find((l) => l.trim() && !l.startsWith("#"));
    description = (firstLine || "Imported agent skill").slice(0, 220);
  }
  return { name, description: description.slice(0, 260) };
}

export async function importSkillFromFiles(
  fileMap: Record<string, string>,
  fallbackName: string,
  source: "zip" | "folder"
): Promise<SkillItem[]> {
  const entries = Object.entries(fileMap);
  const skillMdEntries = entries.filter(([p]) => /(^|\/)SKILL\.md$/i.test(p));

  if (skillMdEntries.length === 0) {
    // Allow importing any single .md file as a skill
    const mdEntry = entries.find(([p]) => p.toLowerCase().endsWith(".md"));
    const content = mdEntry ? mdEntry[1] : Object.values(fileMap)[0] || "";
    const meta = parseSkillMarkdown(content, fallbackName);
    return [
      {
        id: meta.name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-"),
        name: meta.name,
        description: meta.description,
        instructions: content,
        files: fileMap,
        source,
        installed: true,
        enabled: true,
      },
    ];
  }

  return skillMdEntries.map(([mdPath, content]) => {
    const dirPrefix = mdPath.includes("/") ? mdPath.slice(0, mdPath.lastIndexOf("/") + 1) : "";
    const folderName = dirPrefix.replace(/\/$/, "").split("/").pop() || fallbackName;
    const meta = parseSkillMarkdown(content, folderName);
    const scopedFiles: Record<string, string> = {};
    for (const [p, c] of entries) {
      if (dirPrefix && p.startsWith(dirPrefix)) {
        scopedFiles[p.slice(dirPrefix.length)] = c;
      } else if (!dirPrefix) {
        scopedFiles[p] = c;
      }
    }
    return {
      id: meta.name.toLowerCase().replace(/[^a-z0-9-_]+/g, "-"),
      name: meta.name,
      description: meta.description,
      instructions: content,
      files: scopedFiles,
      source,
      installed: true,
      enabled: true,
    };
  });
}

export async function extractZipTextFiles(file: File): Promise<Record<string, string>> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const out: Record<string, string> = {};
  const tasks: Promise<void>[] = [];
  zip.forEach((relPath, entry) => {
    if (entry.dir) return;
    if (/\.(md|txt|json|js|ts|py|sh|yaml|yml|html|css)$/i.test(relPath)) {
      tasks.push(
        entry.async("string").then((txt) => {
          out[relPath.replace(/\\/g, "/")] = txt.slice(0, 60000);
        })
      );
    }
  });
  await Promise.all(tasks);
  return out;
}

export async function extractFolderTextFiles(fileList: FileList): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const f of Array.from(fileList)) {
    const rel = ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name).replace(/\\/g, "/");
    if (/\.(md|txt|json|js|ts|py|sh|yaml|yml|html|css)$/i.test(rel)) {
      out[rel] = (await f.text()).slice(0, 60000);
    }
  }
  return out;
}

export interface PluginBundleResult {
  plugin: PluginItem;
  skills: SkillItem[];
  mcpServers: McpServerItem[];
}

export async function importPluginFromFiles(
  fileMap: Record<string, string>,
  fallbackName: string,
  source: "zip" | "folder" | "json"
): Promise<PluginBundleResult> {
  const manifestKey = Object.keys(fileMap).find((k) =>
    /(^|\/)(plugin|manifest)\.json$/i.test(k)
  ) || Object.keys(fileMap).find((k) => k.toLowerCase().endsWith(".json") && !k.toLowerCase().includes("mcp_config"));

  let manifest: {
    id?: string;
    name?: string;
    description?: string;
    version?: string;
    tools?: CustomToolDef[];
  } = {};

  if (manifestKey) {
    try {
      manifest = JSON.parse(fileMap[manifestKey]);
    } catch {
      manifest = {};
    }
  }

  // Extract any bundled SKILL.md files inside the plugin zip/folder
  const hasSkills = Object.keys(fileMap).some((k) => /(^|\/)SKILL\.md$/i.test(k));
  const skills = hasSkills ? await importSkillFromFiles(fileMap, fallbackName, "zip") : [];
  skills.forEach((s) => {
    s.source = "plugin";
  });

  // Extract any bundled mcp_config.json
  const mcpServers: McpServerItem[] = [];
  const mcpKey = Object.keys(fileMap).find((k) => /(^|\/)mcp_config\.json$/i.test(k));
  if (mcpKey) {
    try {
      const cfg = JSON.parse(fileMap[mcpKey]);
      for (const [mName, mCfg] of Object.entries<Record<string, unknown>>(cfg.mcpServers || {})) {
        const url = String(mCfg.serverUrl || mCfg.url || "");
        if (!url) continue;
        const headers = (mCfg.headers || {}) as Record<string, string>;
        const auth = headers.Authorization || "";
        const token = auth.replace(/^Bearer\s+/i, "");
        mcpServers.push({
          id: mName.toLowerCase().replace(/[^a-z0-9-_]+/g, "-"),
          name: mName,
          description: `Bundled MCP server from plugin ${manifest.name || fallbackName}`,
          url,
          token,
          source: "plugin",
          installed: true,
          enabled: true,
          tools: [],
        });
      }
    } catch {
      // ignore invalid mcp_config.json
    }
  }

  const name = manifest.name || fallbackName.replace(/\.(zip|json)$/i, "");
  const id = (manifest.id || name).toLowerCase().replace(/[^a-z0-9-_]+/g, "-");
  const desc =
    manifest.description ||
    `Imported ${source} plugin (${skills.length} skills, ${(manifest.tools || []).length} tools, ${mcpServers.length} MCP servers)`;

  return {
    plugin: {
      id,
      name,
      description: desc,
      version: manifest.version || "1.0.0",
      source,
      installed: true,
      enabled: true,
      files: fileMap,
      tools: manifest.tools || [],
      bundledSkills: skills.map((s) => s.name),
      bundledMcp: mcpServers.map((m) => m.name),
    },
    skills,
    mcpServers,
  };
}
