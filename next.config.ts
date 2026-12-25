import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    if (process.env.NODE_ENV !== "development") {
      return [];
    }
    return [
      { source: "/api/:path*", destination: "http://127.0.0.1:8765/api/:path*" },
      { source: "/films/:path*", destination: "http://127.0.0.1:8765/films/:path*" },
      { source: "/previews/:path*", destination: "http://127.0.0.1:8765/previews/:path*" },
    ];
  },
};

export default nextConfig;
