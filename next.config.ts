import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  typescript: {
    ignoreBuildErrors: true,// tạm thời npm run buld xoá
  },
};

export default nextConfig;