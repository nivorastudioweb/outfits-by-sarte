import Image from "next/image";
import Link from "next/link";
import { Empty, PageHead, pageNumber, Pager, Pill, readQuery, Scroll, type Query } from "@/components/admin/ui";
import { allows, requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatPaise } from "@/lib/money";
export const metadata = { title: "Products" };
const SIZE = 25;
export default async function Products({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff();
  const { page: p, ...f } = await readQuery(searchParams, ["q", "status", "category", "page"]);
  const page = pageNumber(p), like = `%${(f.q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const { rows, categories } = await asUser(viewer.id, async (tx) => ({
    categories: await tx`select slug, name from public.categories order by sort`,
    rows: await tx`select p.id, p.name, p.status, p.price_paise, p.sale_price_paise, c.name as category, (select url from public.product_images i where i.product_id = p.id order by sort limit 1) as image,
      (select coalesce(sum(stock), 0)::int from public.product_variants v where v.product_id = p.id and v.active) as stock, (select count(*)::int from public.product_variants v where v.product_id = p.id) as options, count(*) over ()::int as total
      from public.products p left join public.categories c on c.id = p.category_id where true
      ${f.q ? tx`and (p.name ilike ${like} or exists (select 1 from public.product_variants v where v.product_id = p.id and v.sku ilike ${like}))` : tx``}
      ${["draft", "published", "archived"].includes(f.status) ? tx`and p.status = ${f.status}` : tx``} ${f.category ? tx`and c.slug = ${f.category}` : tx``}
      order by p.updated_at desc limit ${SIZE} offset ${(page - 1) * SIZE}`,
  }));
  return (
    <>
      <PageHead title="Products">{allows(viewer.role, "manager") && <Link prefetch={false} href="/admin/products/new" className="btn">Add a piece</Link>}</PageHead>
      <form className="mb-6 flex flex-wrap items-end gap-3"><div className="field min-w-60 flex-1"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={f.q} placeholder="Name or SKU" /></div>
        <div className="field"><label htmlFor="status">Status</label><select id="status" name="status" className="input" defaultValue={f.status ?? ""}><option value="">Any</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div>
        <div className="field"><label htmlFor="category">Category</label><select id="category" name="category" className="input" defaultValue={f.category ?? ""}><option value="">Any</option>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
        <button className="btn">Search</button>{Object.keys(f).length > 0 && <Link prefetch={false} href="/admin/products" className="link py-3 text-sm">Clear</Link>}</form>
      {rows.length === 0 ? <Empty>{Object.keys(f).length ? "No pieces match." : "No pieces yet. Add the first one."}</Empty> : (
        <Scroll label="Products"><table className="table"><thead><tr><th scope="col">Piece</th><th scope="col">Status</th><th scope="col">Category</th><th scope="col" className="num">Price</th><th scope="col" className="num">Stock</th></tr></thead><tbody>{rows.map((r) => (
          <tr key={r.id}><td><Link prefetch={false} href={`/admin/products/${r.id}`} className="flex items-center gap-4 hover:underline"><span className="relative block h-14 w-11 flex-none bg-paper">{r.image && <Image src={r.image} alt="" fill sizes="3rem" className="object-cover" />}</span><span className="font-medium">{r.name}</span></Link></td><td><Pill status={r.status} /></td><td>{r.category ?? <span className="text-muted">None</span>}</td><td className="num">{r.price_paise === null ? <span className="text-muted">Not set</span> : formatPaise(r.sale_price_paise ?? r.price_paise)}</td><td className="num">{r.options ? r.stock : <span className="text-muted">No options</span>}</td></tr>))}</tbody></table></Scroll>)}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/products" query={f} />
    </>
  );
}
