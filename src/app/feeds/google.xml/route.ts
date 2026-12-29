import { asPublic } from "@/lib/db";
import { env } from "@/lib/env";
import { realPhotos } from "@/lib/seo";

const esc = (v: unknown) => String(v).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
const rupees = (paise: number) => `${(paise / 100).toFixed(2)} INR`;

/** Every size and colour on sale, in the form Google Merchant Center reads. A piece joins once it has a real photograph. */
export async function GET() {
  const rows = await asPublic((tx) => tx`select v.sku, v.size, v.color, v.stock, v.price_paise as own, p.slug, p.name, coalesce(nullif(p.summary, ''), nullif(p.description, ''), p.name) as about, p.price_paise as price, p.sale_price_paise as sale,
      (select name from public.categories c where c.id = p.category_id) as category, (select jsonb_agg(url order by (color = v.color and v.color <> '') desc, sort) from public.product_images i where i.product_id = p.id) as images
    from public.products p join public.product_variants v on v.product_id = p.id where v.active order by p.published_at desc, v.sort limit 20000`);
  const items = rows.flatMap((r) => {
    const [first, ...more] = realPhotos(r.images ?? []);
    if (!first) return [];
    const tags: [string, unknown][] = [["id", r.sku], ["item_group_id", r.slug], ["title", [r.name, r.color, r.size].filter(Boolean).join(", ").slice(0, 150)], ["description", r.about.slice(0, 5000)], ["link", `${env.siteUrl}/products/${r.slug}`],
      ["image_link", first], ...more.slice(0, 10).map((u): [string, string] => ["additional_image_link", u]), ["availability", r.stock > 0 ? "in_stock" : "out_of_stock"], ["price", rupees(r.own ?? r.price)], ["sale_price", !r.own && r.sale && rupees(r.sale)],
      ["condition", "new"], ["brand", "SARTÉ"], ["identifier_exists", "no"], ["gender", "female"], ["age_group", "adult"], ["color", r.color], ["size", r.size], ["product_type", r.category]];
    return [`<item>${tags.filter(([, v]) => v).map(([k, v]) => `<g:${k}>${esc(v)}</g:${k}>`).join("")}</item>`];
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Outfits by SARTÉ</title><link>${esc(env.siteUrl)}</link><description>Pieces from the boutique in Rajbagh, Srinagar</description>${items.join("\n")}</channel></rss>`, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" } });
}
