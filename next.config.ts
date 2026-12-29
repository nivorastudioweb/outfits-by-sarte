import type { NextConfig } from "next";

// Photographs come from the Neon storage bucket. Read when the site is built, so set it before building.
const storage = new URL(process.env.STORAGE_ENDPOINT || "http://127.0.0.1:54321");
const local = storage.hostname === "127.0.0.1";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    remotePatterns: [{ protocol: storage.protocol === "https:" ? "https" : "http", hostname: storage.hostname, port: storage.port, pathname: "/media/**" }],
    // Only the local stack needs this. Neon never does.
    dangerouslyAllowLocalIP: local,
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000" },
      ],
    }];
  },
};

export default nextConfig;
