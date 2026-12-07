/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    ...(process.env.NODE_ENV === "development"
      ? {
          // Disable the devtools segment explorer that can break on this Windows/Next combo.
          devtoolSegmentExplorer: false,
          // Avoid reusing stale Server Component data across hot reloads.
          serverComponentsHmrCache: false,
        }
      : {}),
  },
  // Keep generated build artifacts off the OneDrive-backed .next tree.
  distDir: ".next-local",
  // Next already serves /_next/static/* as immutable; cache the public/ files too.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
        ],
      },
      {
        source: "/favicon.ico",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

module.exports = nextConfig;
