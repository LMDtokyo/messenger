import type { NextConfig } from "next";
import crypto from "crypto";

const isDev = process.env.NODE_ENV === "development";
const BUILD_ID = process.env.NEXT_BUILD_ID ?? crypto.randomUUID().slice(0, 12);

const cspDirectives = [
  "default-src 'self'",
  isDev
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'"
    : "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https://koto.run",
  isDev
    ? "connect-src 'self' wss: ws: https: http:"
    : "connect-src 'self' blob: https://koto.run wss://koto.run https://relay.nova-proxy.net",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  generateBuildId: () => BUILD_ID,
  env: { NEXT_BUILD_ID: BUILD_ID },

  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
        {
          key: "Permissions-Policy",
          value: "display-capture=(), camera=(self), microphone=(self)",
        },
        {
          key: "Content-Security-Policy",
          value: cspDirectives,
        },
      ],
    },
  ],

  logging: {
    fetches: { fullUrl: false },
  },

  experimental: {
    serverActions: { bodySizeLimit: "1mb" },
  },

  webpack: (config) => {
    config.experiments = { ...config.experiments, asyncWebAssembly: true };
    config.module.rules.push({ test: /\.wasm$/, type: "webassembly/async" });
    return config;
  },
};

export default nextConfig;
