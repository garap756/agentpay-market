import type { NextConfig } from "next";

// Upstream API port, baked into the build (default 4000). NOTE: Next.js
// bakes rewrites at BUILD time — changing this env var requires a rebuild;
// `next start` alone does not re-read it.
const apiPort = process.env.AGENTPAY_API_PORT ?? "4000";

const nextConfig: NextConfig = {
  // Next's gzip compressor buffers small SSE chunks until the stream ends,
  // so the Live Payment Monitor receives zero events while a job runs.
  // Disabling it lets the SSE stream through the rewrite proxy flush each
  // event immediately. Pages/assets are small; the demo serves locally.
  compress: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `http://localhost:${apiPort}/api/:path*` }];
  },
};

export default nextConfig;
