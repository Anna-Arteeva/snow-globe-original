import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  devIndicators: false,
  // The painting route reads these files at runtime, so they must ship with it.
  outputFileTracingIncludes: {
    "/api/object": ["./docs/object-style-guide.md", "./public/scene/cabin.png"],
  },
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
