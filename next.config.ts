import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // The floating dev badge covers the mobile tab bar; build/runtime errors still show.
  devIndicators: false,
  // Off: background shell prerenders with session cookies ran past the auth check and stalled
  // authenticated pages in production. Re-enable once data access uses `use cache: private`.
  partialPrefetching: false,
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
