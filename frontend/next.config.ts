import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    // Changes on every build, so phones pick up the new service worker after a deploy
    NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || Date.now().toString(36),
  },
  async headers() {
    return [
      // Always check for a new service worker and offline list version
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/offline/:file*", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
};

export default nextConfig;
