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
        source: "/favicon.ico",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

module.exports = nextConfig;
