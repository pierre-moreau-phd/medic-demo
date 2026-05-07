import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  transpilePackages: ["@react-pdf/renderer"],
};

export default nextConfig;
