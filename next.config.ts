import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Capas de álbum da iTunes Search API
    remotePatterns: [{ protocol: "https", hostname: "*.mzstatic.com" }],
  },
};

export default nextConfig;
