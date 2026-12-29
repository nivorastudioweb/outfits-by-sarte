import Link from "next/link";
import { SalesChart } from "@/components/admin/chart";
import { Bars, PageHead, Panel, readQuery, Stats, Tabs, type Query } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatDay, statusLabel } from "@/lib/format";
import { formatPaise } from "@/lib/money";
export const metadata = { title: "Reports" };
const isDay = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const spans = { "7": "7 days", "30": "30 days", "90": "90 days", "365": "A year" } as const;
export default async function Reports({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff("manager"), f = await readQuery(searchParams, ["days", "from", "to"]);
  const chosen = isDay(f.from) && isDay(f.to) && f.from <= f.to && Date.parse(f.to) - Date.parse(f.from) <= 366 * 864e5;
  const span = Object.hasOwn(spans, f.days ?? "") ? Number(f.days) : 30;
  const r = await asUser(viewer.id, async (tx) => {
    const [d] = chosen ? [{ from: f.from, to: f.to }] : await tx`select ((now() at time zone 'Asia/Kolkata')::date - ${span - 1}::int)::text as "from", (now() at time zone 'Asia/Kolkata')::date::text as "to"`;
    const local = (col: string) => tx`(${tx(col)} at time zone 'Asia/Kolkata')::date`;
    const paid = tx`paid_at is not null and ${local("paid_at")} between ${d.from}::date and ${d.to}::date`, sold = tx`o.id = i.order_id and o.${tx("paid_at")} is not null and (o.paid_at at time zone 'Asia/Kolkata')::date between ${d.from}::date and ${d.to}::date and o.status <> 'cancelled'`;
    const [now] = await tx`select coalesce(sum(total_paise - refunded_paise), 0)::float8 as sales, count(*)::int as orders, coalesce(sum(refunded_paise), 0)::float8 as refunds, coalesce(sum(discount_paise), 0)::float8 as discounts, coalesce(sum(shipping_paise), 0)::float8 as delivery, coalesce(sum(tax_paise), 0)::float8 as tax from public.orders where ${paid}`;
    const [before] = await tx`select coalesce(sum(total_paise - refunded_paise), 0)::float8 as sales from public.orders where paid_at is not null and ${local("paid_at")} between ${d.from}::date - (${d.to}::date - ${d.from}::date + 1) and ${d.from}::date - 1`;
    const [placed] = await tx`select count(*)::int as n, count(*) filter (where status = 'cancelled' and returned_at is null)::int as cancelled, count(*) filter (where returned_at is not null)::int as returned from public.orders where ${local("created_at")} between ${d.from}::date and ${d.to}::date`;
    return { d, now, before, placed,
      days: await tx`select g::date::text as day, coalesce(sum(o.total_paise - o.refunded_paise), 0)::float8 as total, count(o.id)::int as orders from generate_series(${d.from}::date, ${d.to}::date, interval '1 day') g left join public.orders o on o.paid_at is not null and (o.paid_at at time zone 'Asia/Kolkata')::date = g::date group by g order by g`,
      pieces: await tx`select i.name, sum(i.quantity)::int as n, sum(i.quantity * i.unit_price_paise)::float8 as total from public.order_items i join public.orders o on ${sold} group by i.name order by total desc limit 10`,
      sizes: await tx`select i.size as name, sum(i.quantity)::int as n from public.order_items i join public.orders o on ${sold} where i.size <> '' group by i.size order by n desc limit 8`,
      states: await tx`select coalesce(shipping_address ->> 'state', 'Collected from the boutique') as name, count(*)::int as n from public.orders where ${paid} group by 1 order by n desc limit 8`,
      methods: await tx`select payment_method as name, count(*)::int as n, sum(total_paise - refunded_paise)::float8 as total from public.orders where ${paid} group by 1 order by total desc`,
      codes: await tx`select discount_code as name, count(*)::int as n, sum(discount_paise)::float8 as total from public.orders where discount_code <> '' and status <> 'cancelled' and ${local("created_at")} between ${d.from}::date and ${d.to}::date group by 1 order by n desc limit 10` };
  });
  const change = r.before.sales ? Math.round(((r.now.sales - r.before.sales) / r.before.sales) * 100) : null;
  // A long period is drawn by month. A year of daily bars would be too thin to read.
  const monthly = r.days.length > 100;
  const byMonth = new Map<string, { total: number; orders: number }>();
  for (const x of r.days) { const k = `${x.day.slice(0, 7)}-01`, was = byMonth.get(k) ?? { total: 0, orders: 0 }; byMonth.set(k, { total: was.total + x.total, orders: was.orders + x.orders }); }
  const bars = monthly ? [...byMonth].map(([day, v]) => ({ day, ...v })) : r.days.map((x) => ({ day: x.day as string, total: x.total as number, orders: x.orders as number }));
  const none = <p className="text-sm text-muted">Nothing in these dates.</p>;
  return (
    <>
      <PageHead title="Reports" note={`${formatDay(r.d.from)} to ${formatDay(r.d.to)}`}><a href={`/api/admin/export/orders?from=${r.d.from}&to=${r.d.to}`} download className="btn">Download orders</a></PageHead>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-5"><Tabs label="Period" current={chosen ? "" : String(span)} items={Object.entries(spans).map(([key, label]) => ({ key, label, url: `/admin/reports?days=${key}` }))} />
        <form className="flex flex-wrap items-end gap-3"><div className="field"><label htmlFor="from">From</label><input id="from" name="from" type="date" required className="input min-h-11!" defaultValue={r.d.from} /></div><div className="field"><label htmlFor="to">To</label><input id="to" name="to" type="date" required className="input min-h-11!" defaultValue={r.d.to} /></div><button className="btn btn-line btn-sm">Show</button></form></div>
      <Stats items={[["Sales", formatPaise(r.now.sales), change === null ? "No sales in the period before" : `${change >= 0 ? "Up" : "Down"} ${Math.abs(change)}% on the period before`], ["Paid orders", r.now.orders.toLocaleString("en-IN"), `${r.placed.n} placed`], ["Average order", formatPaise(r.now.orders ? Math.round(r.now.sales / r.now.orders / 100) * 100 : 0)], ["Refunded", formatPaise(r.now.refunds), `${r.placed.cancelled} cancelled, ${r.placed.returned} came back`], ["Discounts given", formatPaise(r.now.discounts)], ["Delivery fees", formatPaise(r.now.delivery)], ["Tax in these orders", formatPaise(r.now.tax)]]} />
      <p className="mt-2 text-xs text-muted">Sales count money received, less refunds, on the day it was paid. Ask your accountant before using these figures for tax.</p>
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <div className="xl:col-span-2"><Panel title={monthly ? "Sales by month" : "Sales by day"}><SalesChart days={bars} monthly={monthly} /></Panel></div>
        <Panel title="Pieces that sold most">{r.pieces.length ? <Bars items={r.pieces.map((x) => ({ label: x.name, value: x.total, text: `${x.n} sold, ${formatPaise(x.total)}` }))} /> : none}</Panel>
        <Panel title="Where orders go">{r.states.length ? <Bars items={r.states.map((x) => ({ label: x.name, value: x.n, text: `${x.n} ${x.n === 1 ? "order" : "orders"}` }))} /> : none}</Panel>
        <Panel title="Sizes that sold">{r.sizes.length ? <Bars items={r.sizes.map((x) => ({ label: x.name, value: x.n, text: `${x.n} sold` }))} /> : none}</Panel>
        <div className="grid content-start gap-6"><Panel title="How people paid">{r.methods.length ? <Bars items={r.methods.map((x) => ({ label: statusLabel[x.name], value: x.total, text: `${x.n} ${x.n === 1 ? "order" : "orders"}, ${formatPaise(x.total)}` }))} /> : none}</Panel>
          <Panel title="Discount codes used" action={<Link prefetch={false} href="/admin/content/discounts" className="link text-sm">All codes</Link>}>{r.codes.length ? <ul className="grid gap-2 text-sm">{r.codes.map((x) => <li key={x.name} className="flex justify-between gap-4"><strong>{x.name}</strong><span>{x.n} {x.n === 1 ? "order" : "orders"}, {formatPaise(x.total)} off</span></li>)}</ul> : none}</Panel></div>
      </div>
    </>
  );
}
