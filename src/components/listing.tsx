import Link from "next/link";
import { FilterBar } from "./filters";
import { ProductGrid } from "./product";
import { NewsletterForm } from "./forms";
import { Heading } from "./narrow";
import { JsonLd } from "./json-ld";
import { Breadcrumbs } from "./breadcrumbs";
import { getFacets, listProducts, PER_PAGE, type Filters } from "@/lib/catalog";
import { getContent, whatsappUrl } from "@/lib/content";
import { itemList, pageData } from "@/lib/seo";

export type Query = Record<string, string | string[] | undefined>;
const many = (v: string | string[] | undefined) => (v === undefined ? [] : Array.isArray(v) ? v : [v]).slice(0, 20);
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const rupees = (v: string) => (/^\d{1,7}$/.test(v) ? Number(v) * 100 : undefined);

export async function Listing({ title, intro, path, query, base = {}, trail = [], empty }: {
  title: string; intro?: string; path: string; query: Query; base?: Filters; trail?: { name: string; path: string }[]; empty?: string;
}) {
  const page = Math.min(500, Math.max(1, Number.parseInt(one(query.page), 10) || 1));
  const sort = one(query.sort) as Filters["sort"];
  const [{ items, total }, facets, { settings }] = await Promise.all([
    listProducts({ ...base, q: one(query.q), size: many(query.size), color: many(query.color), min: rupees(one(query.min)), max: rupees(one(query.max)), sale: base.sale || !!query.sale, stock: !!query.stock, sort, page }),
    getFacets(), getContent(),
  ]);
  const pages = Math.ceil(total / PER_PAGE);
  const filtered = ["q", "size", "color", "min", "max", "sale", "stock"].some((k) => query[k] !== undefined);
  const link = (n: number) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries(query)) for (const x of many(v)) p.append(k, x); if (n > 1) p.set("page", String(n)); else p.delete("page"); return p.size ? `${path}?${p}` : path; };

  return (
    <>
      <div className="wrap pt-8 pb-10"><Breadcrumbs trail={[...trail, { name: title, path }]} /><div className="mt-10"><Heading eyebrow="Shop SARTÉ" title={title} /></div>{intro && <p className="mt-4 max-w-2xl text-lg">{intro}</p>}</div>
      {(items.length > 0 || filtered) && <FilterBar facets={facets} total={total} />}
      <div className="wrap pt-10">
        {items.length > 0 && !filtered && <JsonLd data={pageData("CollectionPage", title, link(page), { mainEntity: itemList(items.map((p) => ({ name: p.name, path: `/products/${p.slug}` })), (page - 1) * PER_PAGE) })} />}
        {items.length > 0 ? <ProductGrid products={items} priority={4} /> : (
          <div className="max-w-xl py-10"><p className="text-lg">{filtered ? "No pieces match. Remove a filter or try another word." : empty ?? "New pieces are being photographed and will appear here."}</p>
            <div className="mt-7 flex flex-wrap gap-3">{filtered ? <Link href={path} className="btn">Clear and start again</Link> : <><Link href="/collections" className="btn">See the collections</Link><a href={whatsappUrl(settings.store.whatsapp, "Hello, which pieces are available at Outfits by SARTÉ at the moment?")} target="_blank" rel="noreferrer" className="btn btn-line">Ask what is available</a></>}</div></div>
        )}
        {pages > 1 && <nav aria-label="Pages" className="mt-16 flex items-center justify-center gap-6">{page > 1 ? <Link href={link(page - 1)} rel="prev" className="btn btn-line btn-sm">Previous</Link> : null}<span className="text-sm">Page {page} of {pages}</span>{page < pages ? <Link href={link(page + 1)} rel="next" className="btn btn-line btn-sm">Next</Link> : null}</nav>}
      </div>
      <section className="wrap mt-24"><div className="grid gap-8 bg-wine px-[7vw] py-14 text-white md:grid-cols-2 md:items-center"><div><h2 className="text-2xl text-white">News from <em>the boutique.</em></h2><p className="mt-3 text-white/80">New pieces and events, by email. Leave whenever you like.</p></div><NewsletterForm /></div></section>
    </>
  );
}
