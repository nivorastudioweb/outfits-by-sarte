import { listProducts } from "@/lib/catalog";
import { getContent, oneLine } from "@/lib/content";
import { env } from "@/lib/env";
import { formatPaise } from "@/lib/money";

/** A plain summary of the shop for AI assistants that look for one. Everything in it is already on the site. */
export async function GET() {
  const [{ settings: { store }, collections, categories, faqs, pages }, { items }] = await Promise.all([getContent(), listProducts({ perPage: 200 })]);
  const link = (name: string, path: string, note = "") => `- [${name}](${env.siteUrl}${path})${note && `: ${note}`}`;
  const part = (title: string, rows: string[]) => (rows.length ? `\n## ${title}\n\n${rows.join("\n")}\n` : "");
  const text = `# ${store.name}\n\n> A fashion boutique in Rajbagh, Srinagar, for kurtas, shawls and embroidered occasion wear.\n\nAddress: ${oneLine(store.address)}, India\nPhone and WhatsApp: ${store.phone}\n${store.hours ? `Open: ${oneLine(store.hours)}\n` : ""}`
    + part("Pieces", items.map((p) => link(p.name, `/products/${p.slug}`, `${formatPaise(p.sale ?? p.price)}${p.in_stock ? "" : ", sold out"}`)))
    + part("Shop by category", categories.filter((c) => c.products > 0).map((c) => link(c.name, `/shop/${c.slug}`, c.description))) + part("Collections", collections.map((c) => link(c.name, `/collections/${c.slug}`, c.note)))
    + part("Questions", faqs.map((f) => `- ${f.question} ${f.answer.replace(/\s+/g, " ")}`))
    + part("Information", [link("Visit and contact", "/contact"), link("Track an order", "/track"), ...pages.map((p) => link(p.title, p.slug === "size-guide" ? "/size-guide" : `/policies/${p.slug}`))]);
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
