import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    const api = process.env.MEDIBRIDGE_API_ORIGIN;
    if (process.env.VERCEL && !api) return [];
    return [{ source: "/api/v1/:path*", destination: (api || "http://127.0.0.1:8000").replace(/\/$/, "") + "/api/v1/:path*" }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
