import Link from "next/link";
import { SalesChart } from "@/components/admin/chart";
import { PageHead, Panel, Pill, Stats } from "@/components/admin/ui";
import { allows, requireStaff } from "@/lib/auth";
import { asUser, service } from "@/lib/db";
import { env } from "@/lib/env";
import { formatMoment } from "@/lib/format";
import { formatPaise } from "@/lib/money";

export default async function Dashboard() {
  const viewer = await requireStaff();
  await service()`select private.release_expired_orders()`;
  const { s, days, recent, low, top, setup } = await asUser(viewer.id, async (tx) => {
    const [s] = await tx`select
      (select count(*)::int from public.orders where status <> 'cancelled') as orders,
      (select count(*)::int from public.products where status = 'published') as products,
      (select count(*)::int from public.profiles) as customers,
      (select coalesce(sum(total_paise - refunded_paise), 0)::float8 from public.orders where paid_at is not null) as revenue,
      (select coalesce(sum(total_paise - refunded_paise), 0)::float8 from public.orders where paid_at > now() - interval '30 days') as month,
      (select count(*)::int from public.orders where status = 'awaiting_payment') as waiting,
      (select count(*)::int from public.orders where status = 'confirmed') as confirmed,
      (select count(*)::int from public.orders where status = 'processing') as processing,
      (select count(*)::int from public.orders where status = 'shipped') as shipped,
      (select count(*)::int from public.orders where status = 'delivered') as delivered,
      (select count(*)::int from public.orders where needs_attention <> '') as attention,
      (select coalesce(sum(total_paise - refunded_paise), 0)::float8 from public.orders where paid_at > now() - interval '60 days' and paid_at <= now() - interval '30 days') as month_before,
      (select count(*)::int from public.orders where (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date and status <> 'cancelled') as today,
      (select count(*)::int from public.orders where status in ('confirmed', 'processing') and packed_at is null) as pack,
      (select count(*)::int from public.orders where status = 'processing' and packed_at is not null) as ready,
      (select count(*)::int from public.orders where estimated_delivery < (now() at time zone 'Asia/Kolkata')::date and status in ('confirmed', 'processing', 'shipped')) as late,
      (select count(*)::int from public.support_requests where status = 'open') as messages, (select count(*)::int from public.reviews where status = 'pending') as reviews,
      (select count(*)::int from public.product_variants v join public.products p on p.id = v.product_id where p.status = 'published' and v.active and v.stock <= v.low_stock_at) as low`;
    const days = await tx`select d::date::text as day, coalesce(sum(o.total_paise - o.refunded_paise), 0)::float8 as total, count(o.id)::int as orders
      from generate_series((now() at time zone 'Asia/Kolkata')::date - 29, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d
      left join public.orders o on o.paid_at is not null and (o.paid_at at time zone 'Asia/Kolkata')::date = d::date group by d order by d`;
    const recent = await tx`select id, number, customer_name, total_paise, status, created_at from public.orders order by created_at desc limit 6`;
    const low = await tx`select v.id, v.sku, v.size, v.color, v.stock, p.id as product_id, p.name from public.product_variants v join public.products p on p.id = v.product_id
      where p.status = 'published' and v.active and v.stock <= v.low_stock_at order by v.stock, p.name limit 6`;
    const top = await tx`select i.name, sum(i.quantity)::int as sold from public.order_items i join public.orders o on o.id = i.order_id where o.paid_at is not null and o.status <> 'cancelled' group by i.name order by sold desc limit 5`;
    const [setup] = await tx`select exists (select 1 from public.products where status = 'published') as products, exists (select 1 from public.shipping_methods where active) as delivery,
      (select count(*)::int from public.pages where published and slug in ('shipping', 'returns', 'privacy', 'terms')) as policies, (select (value ->> 'cod_enabled')::boolean from public.settings where key = 'checkout') as cod`;
    return { s, days: days.map((d) => ({ day: d.day as string, total: d.total as number, orders: d.orders as number })), recent, low, top, setup };
  });
  const todo = [
    [setup.products, "Publish your first piece with its price, sizes and stock. The Shop links then appear on the site.", "/admin/products"],
    [setup.delivery, "Switch on a delivery or pickup method.", "/admin/content/delivery"],
    [!!env.razorpay || setup.cod, "Set up a way to pay: Razorpay keys, or cash on delivery.", "/admin/settings"],
    [setup.policies === 4, "Write and publish your shipping, returns, privacy and terms pages.", "/admin/pages"],
    [!!env.email, "Connect Resend so customers receive order emails.", "/admin/settings"],
  ].filter(([done]) => !done) as [boolean, string, string][];

  const manager = allows(viewer.role, "manager"), first = viewer.name.trim().split(/\s+/)[0];
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })), greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const jobs = ([
    [s.pack, "order to pack", "orders to pack", "/admin/delivery"], [s.ready, "parcel ready to send", "parcels ready to send", "/admin/delivery?view=ready"], [s.late, "order past its delivery date", "orders past their delivery date", "/admin/delivery?view=way&late=1"],
    [s.messages, "message to answer", "messages to answer", "/admin/inbox?status=open"], [s.reviews, "review to approve", "reviews to approve", "/admin/reviews"], [s.low, "option low or sold out", "options low or sold out", "/admin/inventory?low=1"],
  ] as [number, string, string, string][]).filter(([n]) => n > 0);

  return (
    <>
      <PageHead title={`${greeting}${first ? `, ${first}` : ""}`} note={s.today === 0 ? "No orders yet today." : s.today === 1 ? "1 order so far today." : `${s.today} orders so far today.`} />
      {s.attention > 0 && <p className="mb-6 bg-red px-5 py-3 text-white"><Link prefetch={false} href="/admin/orders?attention=1" className="link">{s.attention === 1 ? "1 order needs" : `${s.attention} orders need`} your attention</Link></p>}
      {manager && todo.length > 0 && <div className="mb-8"><Panel title={`Before you open: ${5 - todo.length} of 5 done`}><span aria-hidden="true" className="mb-5 block h-2 bg-mist"><span className="bar block h-full bg-ok" style={{ width: `${(5 - todo.length) * 20}%` }} /></span><ul className="grid gap-2">{todo.map(([, text, url]) => <li key={url + text}><Link prefetch={false} href={url} className="link">{text}</Link></li>)}</ul></Panel></div>}
      <h2 className="mb-4 text-xl">To do now</h2>
      {jobs.length ? <ul className="stagger mb-10 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{jobs.map(([n, one, many, url]) => <li key={url}><Link prefetch={false} href={url} className="tile flex h-full min-h-20 items-center gap-5 border border-line bg-white px-5 py-4"><span className="font-display text-[2.75rem] leading-none text-wine lining-nums" data-count>{n}</span><span>{n === 1 ? one : many}</span></Link></li>)}</ul> : <p className="mb-10 border border-line bg-white p-5">All done. New orders, messages and reviews appear here.</p>}
      <nav aria-label="Shortcuts" className="mb-10 flex flex-wrap gap-3">{manager && <Link prefetch={false} href="/admin/products/new" className="btn">Add a piece</Link>}<Link prefetch={false} href="/admin/orders/new" className="btn btn-line">Take an order</Link>{manager && <Link prefetch={false} href="/admin/content/discounts/new" className="btn btn-line">Make a discount code</Link>}<Link prefetch={false} href="/admin/help" className="btn btn-line">How do I…?</Link></nav>
      <h2 className="mb-4 text-xl">How the shop is doing</h2>
      <Stats items={[["Sales, last 30 days", formatPaise(s.month), s.month_before ? `${formatPaise(s.month_before)} in the 30 days before` : undefined], ["Sales, all time", formatPaise(s.revenue)], ["Orders", s.orders.toLocaleString("en-IN")], ["Customers", s.customers.toLocaleString("en-IN")]]} />
      <p className="mt-2 text-xs text-muted">Sales count money received, less refunds. Cash on delivery counts once delivered.</p>
      <ul className="mt-6 flex flex-wrap gap-3 text-sm">{([["awaiting_payment", s.waiting], ["confirmed", s.confirmed], ["processing", s.processing], ["shipped", s.shipped], ["delivered", s.delivered]] as const).map(([status, n]) => <li key={status}><Link prefetch={false} href={`/admin/orders?status=${status}`} className="flex min-h-11 items-center gap-3 border border-line bg-white px-4 hover:border-wine"><Pill status={status} /><span className="font-medium tabular-nums">{n}</span></Link></li>)}<li className="flex min-h-11 items-center border border-line bg-white px-4">{s.products} published {s.products === 1 ? "piece" : "pieces"}</li></ul>
      <div className="mt-8 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Sales by day"><SalesChart days={days} /></Panel>
        <Panel title="Low stock" action={<Link prefetch={false} href="/admin/inventory?low=1" className="link text-sm">All stock</Link>}>{low.length ? <ul className="grid gap-3 text-sm">{low.map((v) => <li key={v.id} className="flex justify-between gap-4"><Link prefetch={false} href={`/admin/products/${v.product_id}`} className="hover:underline">{v.name}<span className="block text-muted">{[v.color, v.size].filter(Boolean).join(", ") || v.sku}</span></Link><span className={v.stock ? "" : "text-red"}>{v.stock ? `${v.stock} left` : "Sold out"}</span></li>)}</ul> : <p className="text-sm text-muted">Nothing is running low.</p>}</Panel>
        <Panel title="Recent orders" action={<Link prefetch={false} href="/admin/orders" className="link text-sm">All orders</Link>}>{recent.length ? <ul className="divide-y divide-line text-sm">{recent.map((o) => <li key={o.id}><Link prefetch={false} href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:underline"><span><span className="font-medium">{o.number}</span> {o.customer_name}<span className="block text-muted">{formatMoment(o.created_at)}</span></span><span className="flex items-center gap-4"><Pill status={o.status} /><span className="tabular-nums">{formatPaise(o.total_paise)}</span></span></Link></li>)}</ul> : <p className="text-sm text-muted">No orders yet.</p>}</Panel>
        <Panel title="Most ordered">{top.length ? <ol className="grid gap-3 text-sm">{top.map((t) => <li key={t.name} className="flex justify-between gap-4"><span>{t.name}</span><span className="tabular-nums">{t.sold} sold</span></li>)}</ol> : <p className="text-sm text-muted">This fills in from paid orders.</p>}</Panel>
      </div>
    </>
  );
}
