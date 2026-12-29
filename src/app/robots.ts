import type { MetadataRoute } from "next";
import { connection } from "next/server";
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/delivery", "/account", "/api/", "/bag", "/checkout", "/order/", "/auth/", "/images/placeholder-", "/_next/image?url=%2Fimages%2Fplaceholder-"] }, sitemap: `${site}/sitemap.xml` };
}
