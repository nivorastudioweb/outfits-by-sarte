import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getContent } from "@/lib/content";
import { asPublic } from "@/lib/db";
import { env } from "@/lib/env";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [{ collections, categories, pages }, products] = await Promise.all([getContent(), asPublic((tx) => tx`select p.slug, p.updated_at, (select url from public.product_images i where i.product_id = p.id order by sort limit 1) as image from public.products p order by p.published_at desc limit 20000`)]);
  const url = (path: string) => env.siteUrl + path;
  return [
    ...["/", "/shop", "/new", "/collections", "/lookbook", "/about", "/contact", "/faq", "/reviews", "/size-guide", "/track"].map((p) => ({ url: url(p) })),
    ...categories.filter((c) => c.products > 0).map((c) => ({ url: url(`/shop/${c.slug}`) })), ...collections.map((c) => ({ url: url(`/collections/${c.slug}`) })),
    ...pages.filter((p) => p.slug !== "size-guide").map((p) => ({ url: url(`/policies/${p.slug}`) })),
    ...products.map((p) => ({ url: url(`/products/${p.slug}`), lastModified: p.updated_at, images: p.image ? [p.image.startsWith("/") ? url(p.image) : p.image] : undefined })),
  ];
}
