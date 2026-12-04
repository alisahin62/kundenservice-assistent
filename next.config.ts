import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Für Docker: kopiert nur die Dateien, die der Server zur Laufzeit braucht.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
