import type { NextConfig } from "next";

/**
 * Backend (Express) ka address. Browser kabhi seedha backend ko call nahi karta:
 * browser `/api/...` ko call karta hai, aur Next.js us request ko backend tak "rewrite"
 * (proxy) kar deta hai. Fayda: browser ke liye sab kuch ek hi domain par hai, isliye
 * login cookie bina CORS jhanjhat ke kaam karti hai — local aur deployment dono mein.
 */
const backendUrl = (process.env.BACKEND_URL ?? "http://localhost:5000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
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
