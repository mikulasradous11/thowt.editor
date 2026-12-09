import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite (lokální databáze pro vývoj) a sharp nebalit do bundlu.
  serverExternalPackages: ["@electric-sql/pglite", "sharp"],
  experimental: {
    serverActions: {
      // Menu se zmenšuje už v prohlížeči (1080 × 1350 PNG ≈ 0,5–2 MB).
      // Vercel funkce stejně neberou víc než 4,5 MB.
      bodySizeLimit: "4mb",
    },
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
