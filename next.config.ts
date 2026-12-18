import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/inventory",
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_SITE_BUILT_AT: new Date().toISOString(),
  },
};

export default nextConfig;
