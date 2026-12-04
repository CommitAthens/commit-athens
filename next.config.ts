import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Dev only: let phones on the same Wi-Fi open the dev server by the laptop's IP.
  // *.trycloudflare.com = temporary Cloudflare tunnel for testing with phones.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.trycloudflare.com"],
};

export default nextConfig;
