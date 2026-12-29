import "server-only";
import { unstable_cache } from "next/cache";
import { asPublic } from "./db";
import type { ShippingMethod, TaxSettings } from "./money";
import type { ChosenPhotos } from "./photos";

export type Settings = {
  store: { name: string; phone: string; whatsapp: string; email: string; address: string; hours: string; gstin: string; currency: string };
  home: { intro: string };
  announcement: { text: string; link: string; active: boolean };
  tax: TaxSettings;
  checkout: { cod_enabled: boolean };
  social: { instagram: string; facebook: string; youtube: string; pinterest: string };
  seo?: { google: string; bing: string };
  /** Missing until the owner replaces a photograph. */
  photos?: ChosenPhotos;
};
export type Banner = { id: string; placement: "hero" | "feature" | "promo" | "lookbook"; title: string; body: string; image: string | null; image_alt: string; link_label: string; link_url: string };
export type Collection = { id: string; slug: string; name: string; note: string; description: string; image: string | null; image_alt: string; secondary_image: string | null; secondary_alt: string; featured: boolean };
export type Category = { id: string; slug: string; name: string; description: string; image: string | null; products: number };

/** Everything the site chrome and content pages need, cached until someone edits it in the admin panel. */
export const getContent = unstable_cache(async () => asPublic(async (tx) => {
  const [row] = await tx`select
    (select jsonb_object_agg(key, value) from public.settings) as settings,
    (select coalesce(jsonb_agg(n order by sort), '[]') from public.nav_links n) as nav,
    (select coalesce(jsonb_agg(b order by sort), '[]') from public.banners b) as banners,
    (select coalesce(jsonb_agg(c order by sort, name), '[]') from public.collections c) as collections,
    (select coalesce(jsonb_agg(c order by sort, name), '[]') from (select c.*, (select count(*)::int from public.products p where p.category_id = c.id) as products from public.categories c) c) as categories,
    (select coalesce(jsonb_agg(t order by sort), '[]') from public.testimonials t) as testimonials,
    (select coalesce(jsonb_agg(f order by sort), '[]') from public.faqs f) as faqs,
    (select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'title', title) order by title), '[]') from public.pages) as pages,
    (select coalesce(jsonb_agg(s order by sort), '[]') from public.shipping_methods s) as shipping,
    exists (select 1 from public.products) as open`;
  return row as unknown as {
    settings: Settings;
    /** True once a product is published. Until then the site is purely editorial, as it was before the shop. */
    open: boolean; nav: { id: string; placement: "header" | "footer"; label: string; url: string }[]; banners: Banner[];
    collections: Collection[]; categories: Category[]; shipping: ShippingMethod[]; pages: { slug: string; title: string }[];
    testimonials: { id: string; author: string; quote: string; source: string; rating: number | null }[];
    faqs: { id: string; question: string; answer: string }[];
  };
}), ["content"], { tags: ["content", "catalog"], revalidate: 3600 });

export const getPage = unstable_cache(async (slug: string) => asPublic(async (tx) => {
  const [row] = await tx`select slug, title, body, updated_at from public.pages where slug = ${slug}`;
  return (row ?? null) as { slug: string; title: string; body: string; updated_at: string } | null;
}), ["page"], { tags: ["content"], revalidate: 3600 });

/** The address is stored on several lines, as it is written on an envelope. */
export const oneLine = (address: string) => address.split(/\s*\n\s*/).join(" ");
export const paragraphs = (text: string) => text.split("\n");
export const whatsappUrl = (number: string, message: string) => `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
export const directionsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`OUTFITS BY SARTÉ, ${oneLine(address)}, India`)}`;
