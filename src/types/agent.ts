export interface SkillItem {
  id: string;
  name: string;
  description: string;
  instructions: string;
  files?: Record<string, string>;
  source: "marketplace" | "zip" | "folder" | "custom" | "plugin";
  installed: boolean;
  enabled: boolean;
}

export interface CustomToolDef {
  name: string;
  description: string;
  type: "http" | "command";
  url?: string;
  method?: string;
  command?: string;
  parameters?: Record<string, unknown>;
}

export interface PluginItem {
  id: string;
  name: string;
  description: string;
  version?: string;
  source: "marketplace" | "zip" | "folder" | "json" | "custom";
  installed: boolean;
  enabled: boolean;
  tools?: CustomToolDef[];
  bundledSkills?: string[];
  bundledMcp?: string[];
}

export interface McpToolDef {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpServerItem {
  id: string;
  name: string;
  description: string;
  url: string;
  token?: string;
  source: "marketplace" | "custom" | "plugin";
  installed: boolean;
  enabled: boolean;
  tools: McpToolDef[];
}

export interface ToolStep {
  tool: string;
  args: Record<string, unknown>;
  result: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageUrl?: string;
  reasoning?: string;
  steps?: ToolStep[];
  elapsedSec?: number;
  preview?: {
    title: string;
    html: string;
  };
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface PreviewState {
  open: boolean;
  title: string;
  html: string;
  url?: string;
}
