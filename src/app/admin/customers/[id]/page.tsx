import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHead, Panel, Pill } from "@/components/admin/ui";
import { isId } from "@/lib/admin";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { formatPaise } from "@/lib/money";
export const metadata = { title: "Customer" };
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireStaff(), { id } = await params;
  if (!isId(id)) notFound();
  const data = await asUser(viewer.id, async (tx) => {
    const [person] = await tx`select * from public.profiles where id = ${id}`;
    if (!person) return null;
    return { person, orders: await tx`select id, number, status, total_paise, created_at from public.orders where user_id = ${id} order by created_at desc limit 100`, addresses: await tx`select * from public.addresses where user_id = ${id} order by is_default desc`, requests: await tx`select id, message, status, created_at from public.support_requests where user_id = ${id} or lower(email) = lower(${person.email}) order by created_at desc limit 20` };
  });
  if (!data) notFound();
  const { person, orders, addresses, requests } = data;
  return (
    <>
      <PageHead title={person.full_name || person.email} back={["/admin/customers", "All customers"]} note={`Joined ${formatDay(person.created_at)}`} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Orders">{orders.length ? <ul className="divide-y divide-line text-sm">{orders.map((o) => <li key={o.id}><Link prefetch={false} href={`/admin/orders/${o.id}`} className="flex flex-wrap justify-between gap-3 py-3 hover:underline"><span className="font-medium">{o.number}</span><span className="text-muted">{formatDay(o.created_at)}</span><Pill status={o.status} /><span className="tabular-nums">{formatPaise(o.total_paise)}</span></Link></li>)}</ul> : <p className="text-sm text-muted">No orders.</p>}</Panel>
        <div className="grid content-start gap-6"><Panel title="Contact"><p className="text-sm"><a href={`mailto:${person.email}`} className="link">{person.email}</a>{person.phone && <><br /><a href={`tel:${person.phone}`} className="link">{person.phone}</a></>}</p>{addresses.map((a) => <address key={a.id} className="mt-4 text-sm not-italic">{a.full_name}<br />{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</address>)}</Panel>
          <Panel title="Messages">{requests.length ? <ul className="grid gap-4 text-sm">{requests.map((r) => <li key={r.id}><Pill status={r.status} /> <span className="text-muted">{formatDay(r.created_at)}</span><p className="mt-1 line-clamp-3">{r.message}</p></li>)}</ul> : <p className="text-sm text-muted">None.</p>}</Panel></div>
      </div>
    </>
  );
}
