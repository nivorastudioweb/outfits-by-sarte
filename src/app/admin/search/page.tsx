import Image from "next/image";
import Link from "next/link";
import { Empty, PageHead, Panel, Pill, readQuery, type Query } from "@/components/admin/ui";
import { allows, requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { formatPaise } from "@/lib/money";
export const metadata = { title: "Find" };
export default async function Find({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff(), { q = "" } = await readQuery(searchParams, ["q"]), text = q.trim(), like = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
  // Phone numbers are typed with and without spaces and the country code.
  const digits = text.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, ""), phone = digits.length >= 5 ? `%${digits}%` : null;
  const { orders, products, people } = text ? await asUser(viewer.id, async (tx) => ({
    orders: await tx`select id, number, customer_name, status, total_paise, created_at from public.orders where number ilike ${like} or customer_name ilike ${like} or email ilike ${like} or tracking_number ilike ${like} ${phone ? tx`or phone like ${phone}` : tx``} order by created_at desc limit 10`,
    products: await tx`select p.id, p.name, p.status, (select url from public.product_images i where i.product_id = p.id order by sort limit 1) as image from public.products p where p.name ilike ${like} or exists (select 1 from public.product_variants v where v.product_id = p.id and v.sku ilike ${like}) order by p.updated_at desc limit 10`,
    people: await tx`select id, full_name, email, phone from public.profiles where full_name ilike ${like} or email ilike ${like} ${phone ? tx`or phone like ${phone}` : tx``} order by created_at desc limit 10`,
  })) : { orders: [], products: [], people: [] };
  const row = "flex min-h-14 flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2 hover:underline";
  return (
    <>
      <PageHead title={text ? `Results for “${text}”` : "Find anything"} note={text ? undefined : "Type an order number, a name, a phone number, an email, a piece or a SKU in the box on the menu."} />
      {text && !orders.length && !products.length && !people.length && <Empty>Nothing matches. Try part of the name, or just the last digits of the phone number.</Empty>}
      <div className="grid gap-6">
        {orders.length > 0 && <Panel title="Orders" action={<Link prefetch={false} href={`/admin/orders?q=${encodeURIComponent(text)}`} className="link text-sm">Search all orders</Link>}><ul className="divide-y divide-line text-sm">{orders.map((o) => <li key={o.id}><Link prefetch={false} href={`/admin/orders/${o.id}`} className={row}><span><strong>{o.number}</strong> {o.customer_name}</span><span className="flex items-center gap-4"><span className="text-muted">{formatDay(o.created_at)}</span><Pill status={o.status} />{formatPaise(o.total_paise)}</span></Link></li>)}</ul></Panel>}
        {products.length > 0 && <Panel title="Pieces"><ul className="divide-y divide-line text-sm">{products.map((p) => { const inside = <><span className="flex items-center gap-4"><span className="relative block h-12 w-10 flex-none bg-paper">{p.image && <Image src={p.image} alt="" fill sizes="3rem" className="object-cover" />}</span>{p.name}</span><Pill status={p.status} /></>; return <li key={p.id}>{allows(viewer.role, "manager") ? <Link prefetch={false} href={`/admin/products/${p.id}`} className={row}>{inside}</Link> : <Link prefetch={false} href={`/admin/inventory?q=${encodeURIComponent(p.name)}`} className={row}>{inside}</Link>}</li>; })}</ul></Panel>}
        {people.length > 0 && <Panel title="Customers"><ul className="divide-y divide-line text-sm">{people.map((p) => <li key={p.id}><Link prefetch={false} href={`/admin/customers/${p.id}`} className={row}><span>{p.full_name || p.email}</span><span className="text-muted">{[p.email, p.phone].filter(Boolean).join(", ")}</span></Link></li>)}</ul></Panel>}
      </div>
    </>
  );
}
