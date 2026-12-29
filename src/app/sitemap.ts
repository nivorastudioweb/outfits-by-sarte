import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { bestsellerIds, getFacets } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { asPublic } from "@/lib/db";
import { realPhotos } from "@/lib/seo";
import { env } from "@/lib/env";
import { FILM_STILL } from "@/lib/photos";

/** Only pages worth finding: an empty list is left out until it has something to show. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [{ banners, collections, categories, open }, { has_sale }, best, [products, pages]] = await Promise.all([getContent(), getFacets(), bestsellerIds(), asPublic(async (tx) => [
    await tx`select p.slug, p.updated_at, (select jsonb_agg(url order by sort) from public.product_images i where i.product_id = p.id) as images from public.products p order by p.published_at desc limit 20000`,
    await tx`select slug, updated_at from public.pages where slug <> 'size-guide' order by slug`,
  ])]);
  const entry = (path: string, photos: (string | null)[] = [], lastModified?: Date) => { const images = realPhotos(photos); return { url: env.siteUrl + path, lastModified, images: images.length ? images : undefined }; };
  return [
    entry("/", banners.some((b) => b.image === FILM_STILL.url) ? [FILM_STILL.url] : []), entry("/collections"), entry("/lookbook", banners.filter((b) => b.placement === "lookbook").map((b) => b.image)),
    ...["/about", "/contact", "/faq", "/reviews", "/size-guide", "/help", "/track"].map((p) => entry(p)),
    ...[open && "/shop", open && "/new", has_sale && "/sale", best.length > 0 && "/bestsellers"].filter((p) => p !== false).map((p) => entry(p)),
    ...categories.filter((c) => c.products > 0).map((c) => entry(`/shop/${c.slug}`, [c.image])), ...collections.map((c) => entry(`/collections/${c.slug}`, [c.image, c.secondary_image])),
    ...pages.map((p) => entry(`/policies/${p.slug}`, [], p.updated_at)), ...products.map((p) => entry(`/products/${p.slug}`, p.images ?? [], p.updated_at)),
  ];
}
