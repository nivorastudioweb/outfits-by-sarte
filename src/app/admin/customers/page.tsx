import Link from "next/link";
import { Empty, PageHead, pageNumber, Pager, readQuery, Scroll, type Query } from "@/components/admin/ui";
import { allows, requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { formatPaise } from "@/lib/money";
export const metadata = { title: "Customers" };
const SIZE = 25;
export default async function Customers({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff();
  const { page: p, ...f } = await readQuery(searchParams, ["q", "page"]);
  const page = pageNumber(p), like = `%${(f.q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await asUser(viewer.id, (tx) => tx`select p.id, p.email, p.full_name, p.phone, p.created_at, count(*) over ()::int as total,
      (select count(*)::int from public.orders o where o.user_id = p.id and o.status <> 'cancelled') as orders, (select coalesce(sum(total_paise - refunded_paise), 0)::float8 from public.orders o where o.user_id = p.id and o.paid_at is not null) as spent
    from public.profiles p ${f.q ? tx`where p.email ilike ${like} or p.full_name ilike ${like} or p.phone ilike ${like}` : tx``} order by p.created_at desc limit ${SIZE} offset ${(page - 1) * SIZE}`);
  return (
    <>
      <PageHead title="Customers" note="People with an account. Guest orders are found on the Orders page by name or email.">{allows(viewer.role, "manager") && rows.length > 0 && <a href="/api/admin/export/customers" download className="btn btn-line">Download</a>}</PageHead>
      <form className="mb-6 flex flex-wrap items-end gap-3"><div className="field min-w-60 flex-1"><label htmlFor="q">Search</label><input id="q" name="q" type="search" className="input" defaultValue={f.q} placeholder="Name, email or phone" /></div><button className="btn">Search</button></form>
      {rows.length === 0 ? <Empty>{f.q ? "Nobody matches." : "No accounts yet."}</Empty> : <Scroll label="Customers"><table className="table"><thead><tr><th scope="col">Name</th><th scope="col">Phone</th><th scope="col">Joined</th><th scope="col" className="num">Orders</th><th scope="col" className="num">Spent</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td><Link prefetch={false} href={`/admin/customers/${r.id}`} className="link font-medium">{r.full_name || r.email}</Link><span className="block text-xs text-muted">{r.email}</span></td><td>{r.phone}</td><td className="whitespace-nowrap">{formatDay(r.created_at)}</td><td className="num">{r.orders}</td><td className="num">{formatPaise(r.spent)}</td></tr>)}</tbody></table></Scroll>}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/customers" query={f} />
    </>
  );
}
