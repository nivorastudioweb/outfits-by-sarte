import "server-only";
import { unstable_cache } from "next/cache";
import { asPublic, service, type Tx } from "./db";

export type Card = {
  id: string; slug: string; name: string; price: number; sale: number | null; in_stock: boolean;
  images: { url: string; alt: string }[]; colors: { name: string; hex: string }[];
};
export type Variant = { id: string; sku: string; size: string; color: string; color_hex: string; price: number; stock: number };
export type Product = {
  id: string; slug: string; name: string; summary: string; description: string; fabric_care: string;
  price: number; sale: number | null; seo_title: string; seo_description: string;
  category: { slug: string; name: string } | null;
  images: { url: string; alt: string; color: string }[]; variants: Variant[];
  rating: { average: number; count: number };
  reviews: { id: string; author_name: string; rating: number; body: string; created_at: string }[];
};
export type Filters = {
  q?: string; category?: string; collection?: string; size?: string[]; color?: string[];
  min?: number; max?: number; sale?: boolean; stock?: boolean; ids?: string[]; exclude?: string;
  sort?: "newest" | "price-asc" | "price-desc" | "name"; page?: number; perPage?: number;
};
export const PER_PAGE = 12;

const cardColumns = (tx: Tx) => tx`
  p.id, p.slug, p.name, p.price_paise as price, p.sale_price_paise as sale,
  exists (select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0) as in_stock,
  coalesce((select jsonb_agg(jsonb_build_object('url', i.url, 'alt', i.alt) order by i.sort) from
    (select * from public.product_images where product_id = p.id order by sort limit 2) i), '[]') as images,
  coalesce((select jsonb_agg(distinct jsonb_build_object('name', v.color, 'hex', v.color_hex)) from public.product_variants v
    where v.product_id = p.id and v.color <> ''), '[]') as colors`;

function where(tx: Tx, f: Filters) {
  const words = (f.q ?? "").trim().slice(0, 80);
  const like = `%${words.replace(/[\\%_]/g, "\\$&")}%`;
  return tx`true
    ${words ? tx`and (to_tsvector('simple', p.name || ' ' || p.summary || ' ' || p.description) @@ websearch_to_tsquery('simple', ${words}) or p.name ilike ${like}
        or exists (select 1 from public.categories c where c.id = p.category_id and c.name ilike ${like})
        or exists (select 1 from public.product_variants v where v.product_id = p.id and v.color ilike ${like}))` : tx``}
    ${f.category ? tx`and p.category_id = (select id from public.categories where slug = ${f.category})` : tx``}
    ${f.collection ? tx`and exists (select 1 from public.collection_products cp join public.collections c on c.id = cp.collection_id where cp.product_id = p.id and c.slug = ${f.collection})` : tx``}
    ${f.size?.length || f.color?.length || f.stock ? tx`and exists (select 1 from public.product_variants v where v.product_id = p.id
        ${f.size?.length ? tx`and v.size = any(${f.size})` : tx``} ${f.color?.length ? tx`and v.color = any(${f.color})` : tx``} ${f.stock ? tx`and v.stock > 0` : tx``})` : tx``}
    ${f.min ? tx`and coalesce(p.sale_price_paise, p.price_paise) >= ${f.min}` : tx``}
    ${f.max ? tx`and coalesce(p.sale_price_paise, p.price_paise) <= ${f.max}` : tx``}
    ${f.sale ? tx`and p.sale_price_paise is not null` : tx``}
    ${f.ids ? tx`and p.id = any(${f.ids}::uuid[])` : tx``}
    ${f.exclude ? tx`and p.id <> ${f.exclude}` : tx``}`;
}

export async function listProducts(f: Filters): Promise<{ items: Card[]; total: number }> {
  if (f.ids && f.ids.length === 0) return { items: [], total: 0 };
  const perPage = f.perPage ?? PER_PAGE;
  return asPublic(async (tx) => {
    const order = f.sort === "price-asc" ? tx`coalesce(p.sale_price_paise, p.price_paise)` : f.sort === "price-desc" ? tx`coalesce(p.sale_price_paise, p.price_paise) desc`
      : f.sort === "name" ? tx`p.name` : f.ids ? tx`array_position(${f.ids}::uuid[], p.id)` : tx`p.published_at desc`;
    const rows = await tx`select ${cardColumns(tx)}, count(*) over ()::int as total from public.products p
      where ${where(tx, f)} order by ${order}, p.id limit ${perPage} offset ${((f.page ?? 1) - 1) * perPage}`;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the count is dropped from each card
    return { items: rows.map(({ total: _total, ...card }) => card as Card), total: rows[0]?.total ?? 0 };
  });
}

/** Sizes, colours and price range that exist right now, so no filter leads nowhere. */
export const getFacets = unstable_cache(async () => asPublic(async (tx) => {
  const [row] = await tx`select
    coalesce((select jsonb_agg(size order by o) from (select size, min(sort) as o from public.product_variants where size <> '' group by size) s), '[]') as sizes,
    coalesce((select jsonb_agg(jsonb_build_object('name', color, 'hex', hex) order by color) from (select color, max(color_hex) as hex from public.product_variants where color <> '' group by color) c), '[]') as colors,
    exists (select 1 from public.products where sale_price_paise is not null) as has_sale`;
  return row as unknown as { sizes: string[]; colors: { name: string; hex: string }[]; has_sale: boolean };
}), ["facets"], { tags: ["catalog"], revalidate: 600 });

export const featuredProducts = unstable_cache(async (limit: number) => asPublic(async (tx) =>
  [...await tx<Card[]>`select ${cardColumns(tx)} from public.products p where p.featured order by p.published_at desc limit ${limit}`]),
["featured"], { tags: ["catalog"], revalidate: 600 });

/** Ranked by pieces sold in paid orders. Empty until something has sold. */
export const bestsellerIds = unstable_cache(async () =>
  (await service()`select i.product_id as id from public.order_items i join public.orders o on o.id = i.order_id
    where o.payment_status in ('paid', 'partially_refunded') and o.status <> 'cancelled' and i.product_id is not null
    group by i.product_id order by sum(i.quantity) desc limit 24`).map((r) => r.id as string),
["bestsellers"], { tags: ["catalog"], revalidate: 600 });

export async function getProduct(slug: string): Promise<Product | null> {
  // Give back stock held by abandoned payments before showing availability.
  await service()`select private.release_expired_orders()`;
  return asPublic(async (tx) => {
    const [row] = await tx`select p.id, p.slug, p.name, p.summary, p.description, p.fabric_care, p.price_paise as price, p.sale_price_paise as sale,
      p.seo_title, p.seo_description,
      (select jsonb_build_object('slug', c.slug, 'name', c.name) from public.categories c where c.id = p.category_id) as category,
      coalesce((select jsonb_agg(jsonb_build_object('url', i.url, 'alt', i.alt, 'color', i.color) order by i.sort) from public.product_images i where i.product_id = p.id), '[]') as images,
      coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'sku', v.sku, 'size', v.size, 'color', v.color, 'color_hex', v.color_hex,
        'price', coalesce(v.price_paise, p.sale_price_paise, p.price_paise), 'stock', least(v.stock, 10)) order by v.sort, v.size) from public.product_variants v where v.product_id = p.id), '[]') as variants,
      (select jsonb_build_object('average', coalesce(round(avg(r.rating), 1), 0), 'count', count(*)) from public.reviews r where r.product_id = p.id) as rating,
      coalesce((select jsonb_agg(r order by r.created_at desc) from (select id, author_name, rating, body, created_at from public.reviews where product_id = p.id order by created_at desc limit 20) r), '[]') as reviews
      from public.products p where p.slug = ${slug}`;
    return (row ?? null) as Product | null;
  });
}

export async function relatedProducts(product: Product): Promise<Card[]> {
  const same = product.category ? (await listProducts({ category: product.category.slug, exclude: product.id, perPage: 4 })).items : [];
  if (same.length >= 4) return same;
  const more = (await listProducts({ exclude: product.id, perPage: 8 })).items.filter((c) => !same.some((s) => s.id === c.id));
  return [...same, ...more].slice(0, 4);
}
