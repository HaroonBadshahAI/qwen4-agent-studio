export interface SkillItem {
  id: string;
  name: string;
  description: string;
  path: string;
  dir: string;
  rel: string;
}

export interface PluginItem {
  id: string;
  name: string;
  description: string;
  enabled_default?: boolean;
  custom_file?: string;
}

export interface McpServerItem {
  name: string;
  url: string;
  enabled: boolean;
  source: string;
  cached_tools: number;
}

export interface FilmItem {
  name: string;
  url: string;
  size_mb: number;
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
    url?: string;
  };
}

export interface PreviewState {
  open: boolean;
  title: string;
  html: string;
  url?: string;
}
