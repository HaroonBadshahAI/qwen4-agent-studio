import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Qwen4 Agent Studio — Kaggle GPU + Skills, Plugins, MCP & Live Preview",
  description:
    "Modular Next.js interface turning Kaggle-hosted Qwen4-35B-A3B into a complete interactive AI agent with Skills, Plugins, MCP servers, Vision, Audio TTS, MP4 Video Rendering, and Live Code Preview.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0d14] text-[#e6edf3] antialiased">
        {children}
      </body>
    </html>
  );
}
