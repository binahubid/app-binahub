import type { NextConfig } from "next";
import { appNextConfig } from "./config/app-next-config";

const nextConfig: NextConfig = {
  ...appNextConfig,
  turbopack: {
    ...appNextConfig.turbopack,
    root: __dirname,
  },
};

export default nextConfig;
