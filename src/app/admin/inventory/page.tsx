import Link from "next/link";
import { setStock } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { Empty, PageHead, pageNumber, Pager, readQuery, Scroll, type Query } from "@/components/admin/ui";
import { allows, requireStaff } from "@/lib/auth";
import { asUser, service } from "@/lib/db";
export const metadata = { title: "Stock" };
const SIZE = 50;
export default async function Inventory({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff(), manager = allows(viewer.role, "manager");
  const { page: p, ...f } = await readQuery(searchParams, ["q", "low", "page"]);
  const page = pageNumber(p), like = `%${(f.q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  await service()`select private.release_expired_orders()`;
  const rows = await asUser(viewer.id, (tx) => tx`select v.id, v.sku, v.size, v.color, v.stock, v.low_stock_at, v.active, p.id as product_id, p.name,
      (select coalesce(sum(i.quantity), 0)::int from public.order_items i join public.orders o on o.id = i.order_id where i.variant_id = v.id and o.stock_held and o.status in ('awaiting_payment', 'confirmed', 'processing')) as reserved, count(*) over ()::int as total
    from public.product_variants v join public.products p on p.id = v.product_id where p.status <> 'archived'
    ${f.q ? tx`and (v.sku ilike ${like} or p.name ilike ${like})` : tx``} ${f.low ? tx`and v.stock <= v.low_stock_at` : tx``} order by p.name, v.sort limit ${SIZE} offset ${(page - 1) * SIZE}`);
  return (
    <>
      <PageHead title="Stock" note="What is free to sell now. Pieces in open orders are already taken off and shown as reserved.">{manager && <a href="/api/admin/export/stock" download className="btn btn-line">Download</a>}</PageHead>
      <form className="mb-6 flex flex-wrap items-end gap-3"><div className="field min-w-60 flex-1"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={f.q} placeholder="Name or SKU" /></div><label className="check min-h-12 items-center! text-sm"><input type="checkbox" className="mt-0!" name="low" value="1" defaultChecked={!!f.low} />Low or sold out</label><button className="btn">Search</button></form>
      {rows.length === 0 ? <Empty>{Object.keys(f).length ? "Nothing matches." : "Add sizes to a piece and their stock appears here."}</Empty> : (
        <Scroll label="Stock"><table className="table"><thead><tr><th scope="col">Piece</th><th scope="col">Option</th><th scope="col">SKU</th><th scope="col" className="num">Reserved</th><th scope="col">Free to sell</th></tr></thead><tbody>{rows.map((v) => (
          <tr key={v.id}><td>{manager ? <Link prefetch={false} href={`/admin/products/${v.product_id}`} className="hover:underline">{v.name}</Link> : v.name}</td><td>{[v.color, v.size].filter(Boolean).join(", ") || "One option"}{!v.active && <span className="text-muted">, not for sale</span>}</td><td className="text-xs">{v.sku}</td><td className="num">{v.reserved}</td>
            <td>{manager ? <ActionForm key={v.stock} action={setStock} hidden={{ id: v.id, loaded: String(v.stock) }} button="Set" buttonClass="btn btn-line btn-sm" className="flex flex-wrap items-center gap-2"><input name="stock" inputMode="numeric" aria-label={`Stock of ${v.name}, ${v.sku}`} defaultValue={v.stock} className={`input min-h-11! w-20! ${v.stock <= v.low_stock_at ? "border-red!" : ""}`} /></ActionForm> : v.stock}</td></tr>))}</tbody></table></Scroll>)}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/inventory" query={f} />
    </>
  );
}
