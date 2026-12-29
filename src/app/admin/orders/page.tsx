import Link from "next/link";
import { Empty, PageHead, pageNumber, Pager, Pill, readQuery, Scroll, type Query } from "@/components/admin/ui";
import { allows, requireStaff } from "@/lib/auth";
import { asUser, service } from "@/lib/db";
import { formatMoment, statusLabel } from "@/lib/format";
import { formatPaise } from "@/lib/money";
export const metadata = { title: "Orders" };
const SIZE = 25;
const day = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : "");
const statuses = ["awaiting_payment", "confirmed", "processing", "shipped", "delivered", "cancelled"], payments = ["unpaid", "paid", "failed", "partially_refunded", "refunded"];
export default async function Orders({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff();
  const { page: p, ...f } = await readQuery(searchParams, ["q", "status", "payment", "attention", "from", "to", "page"]);
  const page = pageNumber(p), like = `%${(f.q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  await service()`select private.release_expired_orders()`;
  const rows = await asUser(viewer.id, (tx) => tx`select o.id, o.number, o.customer_name, o.email, o.total_paise, o.status, o.payment_status, o.payment_method, o.needs_attention, o.returned_at, o.created_at, count(*) over ()::int as total from public.orders o where true
    ${f.q ? tx`and (o.number ilike ${like} or o.email ilike ${like} or o.customer_name ilike ${like} or o.phone ilike ${like} or o.tracking_number ilike ${like})` : tx``}
    ${statuses.includes(f.status) ? tx`and o.status = ${f.status}` : tx``} ${payments.includes(f.payment) ? tx`and o.payment_status = ${f.payment}` : tx``} ${f.attention ? tx`and o.needs_attention <> ''` : tx``}
    ${day(f.from) ? tx`and (o.created_at at time zone 'Asia/Kolkata')::date >= ${f.from}::date` : tx``} ${day(f.to) ? tx`and (o.created_at at time zone 'Asia/Kolkata')::date <= ${f.to}::date` : tx``}
    order by o.created_at desc limit ${SIZE} offset ${(page - 1) * SIZE}`);
  const total = rows[0]?.total ?? 0;
  return (
    <>
      <PageHead title="Orders"><div className="flex flex-wrap gap-3">{allows(viewer.role, "manager") && <a href={`/api/admin/export/orders?${new URLSearchParams({ from: day(f.from), to: day(f.to) })}`} download className="btn btn-line">Download</a>}<Link prefetch={false} href="/admin/orders/new" className="btn">Take an order</Link></div></PageHead>
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <div className="field min-w-60 flex-1"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={f.q} placeholder="Order number, name, email, phone or tracking" /></div>
        <div className="field"><label htmlFor="status">Order</label><select id="status" name="status" className="input" defaultValue={f.status ?? ""}><option value="">Any</option>{statuses.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}</select></div>
        <div className="field"><label htmlFor="payment">Payment</label><select id="payment" name="payment" className="input" defaultValue={f.payment ?? ""}><option value="">Any</option>{payments.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}</select></div>
        <div className="field"><label htmlFor="from">From</label><input id="from" name="from" type="date" className="input" defaultValue={day(f.from)} /></div><div className="field"><label htmlFor="to">To</label><input id="to" name="to" type="date" className="input" defaultValue={day(f.to)} /></div>
        <label className="check min-h-12 items-center! text-sm"><input type="checkbox" className="mt-0!" name="attention" value="1" defaultChecked={!!f.attention} />Needs attention</label>
        <button className="btn">Search</button>{Object.keys(f).length > 0 && <Link prefetch={false} href="/admin/orders" className="link py-3 text-sm">Clear</Link>}
      </form>
      {rows.length === 0 ? <Empty>{Object.keys(f).length ? "No orders match." : "No orders yet. They appear here the moment a customer checks out."}</Empty> : (
        <Scroll label="Orders"><table className="table"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th><th scope="col">Placed</th><th scope="col">Status</th><th scope="col">Payment</th><th scope="col" className="num">Total</th></tr></thead><tbody>{rows.map((o) => (
          <tr key={o.id}><td><Link prefetch={false} href={`/admin/orders/${o.id}`} className="link font-medium">{o.number}</Link>{o.needs_attention && <span className="block text-xs text-red">Needs attention</span>}</td><td>{o.customer_name}<span className="block text-xs text-muted">{o.email}</span></td><td className="whitespace-nowrap">{formatMoment(o.created_at)}</td><td><Pill status={o.returned_at ? "returned" : o.status} /></td><td><Pill status={o.payment_status} /><span className="block text-xs text-muted">{statusLabel[o.payment_method]}</span></td><td className="num">{formatPaise(o.total_paise)}</td></tr>))}</tbody></table></Scroll>)}
      <Pager page={page} total={total} size={SIZE} path="/admin/orders" query={f} />
    </>
  );
}
