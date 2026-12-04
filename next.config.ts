import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  // The home page is the showcase (front/mock-showcase), served as its own static page from
  // public/showcase. The ceremony pages (/hatch, /match, /dispatch) stay in the app.
  async rewrites() {
    return {
      beforeFiles: [{ source: "/", destination: "/showcase/index.html" }],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default config;
