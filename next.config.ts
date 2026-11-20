import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Off: its staged rendering froze new database connections inside pages (endless loading in
  // production). Signed-in pages are per-request anyway, so classic dynamic rendering is right here.
  cacheComponents: false,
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
