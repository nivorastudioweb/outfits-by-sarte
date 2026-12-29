import Image from "next/image";
import Link from "next/link";
import { MapPin, MessageCircle, Phone } from "lucide-react";
import { assignDelivery, returnOrder, sendOut, setOrderStatus, setPacked } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { PickAll, PrintChosen } from "@/components/admin/pick";
import { Empty, PageHead, pageNumber, Pager, readQuery, Tabs, type Query } from "@/components/admin/ui";
import { Field } from "@/components/forms";
import { allows, requireStaff } from "@/lib/auth";
import { mapsUrl } from "@/lib/client-links";
import { asUser, type Tx } from "@/lib/db";
import { formatDay, formatMoment } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import type { Address } from "@/lib/orders";
export const metadata = { title: "Delivery" };

const SIZE = 20;
const views = {
  pack: { label: "To pack", empty: "Nothing to pack. New orders appear here once they are confirmed.", help: "Gather the pieces, print a slip, then mark the order as packed." },
  ready: { label: "Ready to go", empty: "Nothing is waiting to leave.", help: "Give each parcel to a delivery person or a courier. The customer is told it is on its way." },
  way: { label: "On the way", empty: "No parcels are out at the moment.", help: "Mark a parcel as delivered, or record that it came back." },
  collect: { label: "To be collected", empty: "Nobody is due to collect an order.", help: "These customers come to the boutique." },
  done: { label: "Delivered", empty: "Nothing has been delivered yet.", help: "Finished orders, latest first." },
  back: { label: "Came back", empty: "No parcels have come back.", help: "Parcels that were refused or could not be delivered." },
} as const;
type View = keyof typeof views;
const where = (tx: Tx, view: View) => ({
  pack: tx`o.status in ('confirmed', 'processing') and o.packed_at is null`,
  ready: tx`o.status = 'processing' and o.packed_at is not null`,
  way: tx`o.status = 'shipped' and not o.is_pickup`,
  collect: tx`o.status = 'shipped' and o.is_pickup`,
  done: tx`o.status = 'delivered'`,
  back: tx`o.returned_at is not null`,
})[view];
const today = (tx: Tx) => tx`(now() at time zone 'Asia/Kolkata')::date`;

type Parcel = { assigned_to?: string | null; courier?: string; tracking_number?: string; tracking_url?: string; due?: string | null };
function SendFields({ o, names }: { o?: Parcel; names: React.ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Delivery person" as="select" name="person" defaultValue={o?.assigned_to ?? ""}>{names}</Field><Field label="Or courier company" name="courier" maxLength={80} defaultValue={o?.courier} />
      {o && <><Field label="Tracking number (optional)" name="tracking_number" maxLength={80} defaultValue={o.tracking_number} /><Field label="Tracking link (optional)" name="tracking_url" type="url" defaultValue={o.tracking_url} /></>}
      <Field label="Expected by (optional)" name="estimated_delivery" type="date" defaultValue={o?.due ?? ""} />
    </div>
  );
}

export default async function Delivery({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff(), { page: p, ...f } = await readQuery(searchParams, ["view", "late", "q", "page"]);
  const view = (Object.hasOwn(views, f.view ?? "") ? f.view : "pack") as View, page = pageNumber(p), like = `%${(f.q ?? "").replace(/[\\%_]/g, "\\$&")}%`;
  const { n, rows, people, methods } = await asUser(viewer.id, async (tx) => ({
    n: (await tx`select ${Object.keys(views).map((v, i) => tx`${i ? tx`,` : tx``} count(*) filter (where ${where(tx, v as View)})::int as ${tx(v)}`)},
      count(*) filter (where o.estimated_delivery < ${today(tx)} and o.status in ('confirmed', 'processing', 'shipped'))::int as late,
      count(*) filter (where o.delivered_at > date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata')::int as done_today,
      coalesce(sum(o.total_paise) filter (where o.status = 'shipped' and o.payment_method = 'cod'), 0)::float8 as cash from public.orders o`)[0],
    rows: await tx`select o.*, o.estimated_delivery::text as due, coalesce(o.estimated_delivery < ${today(tx)} and o.status in ('confirmed', 'processing', 'shipped'), false) as late, coalesce(nullif(p.full_name, ''), p.email) as person,
        (select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'size', i.size, 'color', i.color, 'image', i.image, 'quantity', i.quantity) order by i.name) from public.order_items i where i.order_id = o.id) as items,
        (select jsonb_agg(jsonb_build_object('message', e.message, 'at', e.created_at) order by e.id desc) from public.order_events e where e.order_id = o.id and e.kind = 'attempt') as attempts, count(*) over ()::int as total
      from public.orders o left join public.profiles p on p.id = o.assigned_to where ${where(tx, view)} ${f.late ? tx`and o.estimated_delivery < ${today(tx)}` : tx``}
      ${f.q ? tx`and (o.number ilike ${like} or o.customer_name ilike ${like} or o.phone ilike ${like} or o.tracking_number ilike ${like} or o.shipping_address ->> 'city' ilike ${like} or o.shipping_address ->> 'pincode' ilike ${like})` : tx``}
      order by ${view === "done" ? tx`o.delivered_at desc` : view === "back" ? tx`o.returned_at desc` : tx`o.estimated_delivery nulls last, o.created_at`} limit ${SIZE} offset ${(page - 1) * SIZE}`,
    people: await tx`select s.user_id as id, s.role, coalesce(nullif(p.full_name, ''), p.email) as name from public.staff s join public.profiles p on p.id = s.user_id order by s.role, name`,
    methods: await tx`select count(*) filter (where active)::int as active from public.shipping_methods`,
  }));
  const bulk = view === "pack" || view === "ready";
  const names = <><option value="">Nobody yet, or a courier company</option>{people.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</>;

  return (
    <>
      <PageHead title="Delivery" note="Every order from packing to the customer’s door."><div className="flex flex-wrap gap-3">{allows(viewer.role, "manager") && <Link prefetch={false} href="/admin/content/delivery" className="btn btn-line btn-sm">Fees and methods</Link>}{viewer.role === "owner" && <Link prefetch={false} href="/admin/staff" className="btn btn-line btn-sm">Add a delivery person</Link>}</div></PageHead>
      {methods[0].active === 0 && <p className="mb-6 border border-red bg-white p-4 text-sm">No delivery method is switched on, so customers cannot check out. <Link prefetch={false} href="/admin/content/delivery" className="link">Switch one on</Link></p>}
      <dl className="mb-8 grid grid-cols-2 gap-px border border-line bg-line xl:grid-cols-4">{[["To pack", n.pack, "/admin/delivery"], ["Out now", n.way, "/admin/delivery?view=way"], ["Delivered today", n.done_today, "/admin/delivery?view=done"], ["Cash still to collect", formatPaise(n.cash), "/admin/delivery?view=way"]].map(([label, value, url]) => <div key={label} className="tile relative bg-white p-5"><dt className="text-sm text-muted"><Link prefetch={false} href={url} className="after:absolute after:inset-0">{label}</Link></dt><dd className="mt-1 text-2xl font-medium tabular-nums">{value}</dd></div>)}</dl>
      {n.late > 0 && <p className="mb-6 border-l-2 border-red bg-white px-5 py-3">{n.late === 1 ? "1 order is" : `${n.late} orders are`} past the date you gave the customer. Look for “Late” below, or change the date on the order.</p>}
      <Tabs label="Delivery stages" current={view} items={Object.entries(views).map(([key, v]) => ({ key, label: v.label, count: n[key], url: `/admin/delivery?view=${key}` }))} />
      <div className="my-5 flex flex-wrap items-end justify-between gap-4"><p className="max-w-xl text-sm text-muted">{views[view].help}</p><form className="flex gap-2"><input type="hidden" name="view" value={view} /><input name="q" type="search" className="input min-h-11! w-64!" defaultValue={f.q} placeholder="Order, name, phone, town or PIN" aria-label="Search this list" /><button className="btn btn-line btn-sm">Find</button></form></div>
      {rows.length === 0 ? <Empty>{f.q ? "Nothing here matches." : views[view].empty}</Empty> : <>
        {bulk && <div className="mb-4 border border-line bg-mist p-4"><div className="flex flex-wrap items-center gap-x-5 gap-y-3"><PickAll form="bulk" /><PrintChosen form="bulk" kind="slip" label="Print packing slips" /><PrintChosen form="bulk" kind="label" label="Print address labels" />
          {view === "pack" && <ActionForm id="bulk" action={setPacked} button="Mark as packed" buttonClass="btn btn-sm" className="flex flex-wrap items-center gap-3" />}</div>
          {view === "ready" && <details className="mt-3"><summary className="link inline-block list-none py-2 text-sm">Send the chosen parcels together</summary><ActionForm id="bulk" action={sendOut} button="Send out" pending="Sending…" buttonClass="btn btn-sm" className="mt-3 grid max-w-3xl gap-4"><SendFields names={names} /></ActionForm></details>}</div>}
        <ul className="stagger grid gap-4">{rows.map((o) => { const a = o.shipping_address as Address | null, phone = a?.phone ?? o.phone, items = o.items as { id: string; name: string; size: string; color: string; image: string | null; quantity: number }[]; return (
          <li key={o.id} className="grid gap-5 border border-line bg-white p-5 lg:grid-cols-[1.2fr_1.2fr_1.1fr] lg:gap-8">
            <div className="flex gap-4">{bulk && <input form="bulk" type="checkbox" name="id" value={o.id} aria-label={`Choose order ${o.number}`} className="mt-1 h-5 w-5 flex-none accent-wine" />}
              <div className="min-w-0"><p className="flex flex-wrap items-center gap-2"><Link prefetch={false} href={`/admin/orders/${o.id}`} className="link font-medium">{o.number}</Link>{o.late && <span className="bg-red px-2 py-0.5 text-xs text-white">Late</span>}{o.is_pickup && <span className="bg-champagne px-2 py-0.5 text-xs">Collects it</span>}</p>
                <p className="mt-1 text-xs text-muted">Placed {formatMoment(o.created_at)}{o.due && <>. Expected by {formatDay(o.due)}</>}</p>
                <ul className="mt-3 grid gap-2">{items.map((i) => <li key={i.id} className="flex items-center gap-3 text-sm"><span className="relative block h-12 w-10 flex-none bg-paper">{i.image && <Image src={i.image} alt="" fill sizes="3rem" className="object-cover" />}</span><span>{i.quantity} × {i.name}<span className="block text-xs text-muted">{[i.color, i.size].filter(Boolean).join(", ")}</span></span></li>)}</ul></div></div>
            <div className="text-sm"><p className="font-medium">{a?.full_name ?? o.customer_name}</p>{a ? <address className="not-italic">{a.line1}{a.line2 && <>, {a.line2}</>}<br />{a.city} {a.pincode}, {a.state}</address> : <p className="text-muted">{o.shipping_method}</p>}
              <p className="mt-2 flex flex-wrap gap-x-5"><a href={`tel:${phone}`} className="link inline-flex min-h-11 items-center gap-2"><Phone size={15} aria-hidden="true" />{phone}</a><a href={`https://wa.me/${phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`} target="_blank" rel="noreferrer" className="link inline-flex min-h-11 items-center gap-2"><MessageCircle size={15} aria-hidden="true" />WhatsApp</a>{a && <a href={mapsUrl(a)} target="_blank" rel="noreferrer" className="link inline-flex min-h-11 items-center gap-2"><MapPin size={15} aria-hidden="true" />Map</a>}</p>
              {o.customer_note && <p className="mt-1 border-l-2 border-champagne pl-3 whitespace-pre-line">{o.customer_note}</p>}</div>
            <div className="grid content-start gap-3 text-sm"><p className={o.payment_method === "cod" && o.payment_status !== "paid" ? "font-medium text-wine" : "text-muted"}>{o.payment_method === "cod" ? (o.payment_status === "paid" ? `${formatPaise(o.total_paise)} received` : `Collect ${formatPaise(o.total_paise)}`) : o.payment_status === "paid" ? "Paid online. Nothing to collect." : "Paid online, see the order for refunds."}</p>
              {(o.person || o.courier) && <p>With {[o.person, o.courier].filter(Boolean).join(", ")}{o.tracking_number && <>, {o.tracking_url ? <a href={o.tracking_url} target="_blank" rel="noreferrer" className="link">{o.tracking_number}</a> : o.tracking_number}</>}</p>}
              {o.attempts?.map((e: { message: string; at: string }) => <p key={e.at} className="border-l-2 border-red pl-3">{e.message.replace(/^We tried to deliver your order and could not\. /, "Tried: ")} <span className="text-muted">{formatMoment(e.at)}</span></p>)}
              {view === "pack" && <ActionForm action={setPacked} hidden={{ id: o.id }} button="Mark as packed" buttonClass="btn btn-sm" className="grid gap-2" />}
              {view === "ready" && (o.is_pickup ? <ActionForm action={setOrderStatus} hidden={{ id: o.id, status: "shipped" }} button="Ready to collect" buttonClass="btn btn-sm" className="grid gap-2" /> : <details><summary className="btn btn-sm list-none">Send out</summary><ActionForm action={sendOut} hidden={{ id: o.id }} button="Confirm, it has left" pending="Sending…" buttonClass="btn btn-sm" className="mt-4 grid gap-4"><SendFields o={o} names={names} /></ActionForm></details>)}
              {view === "ready" && <ActionForm action={setPacked} hidden={{ id: o.id, packed: "no" }} button="Not packed after all" buttonClass="link py-2 text-sm" className="grid gap-2" />}
              {(view === "way" || view === "collect") && <>
                <ActionForm action={setOrderStatus} hidden={{ id: o.id, status: "delivered" }} button={o.is_pickup ? "Mark as collected" : "Mark as delivered"} buttonClass="btn btn-sm" className="grid gap-2" confirm={o.payment_method === "cod" ? `Was ${formatPaise(o.total_paise)} received for order ${o.number}? This records it as paid.` : undefined} />
                {view === "way" && <details><summary className="link inline-block list-none py-2">Change who carries it</summary><ActionForm key={o.assigned_to} action={assignDelivery} hidden={{ id: o.id }} button="Save" buttonClass="btn btn-line btn-sm" className="mt-2 grid gap-3"><Field label="Delivery person" as="select" name="person" defaultValue={o.assigned_to ?? ""}>{names}</Field></ActionForm></details>}
                <details><summary className="link inline-block list-none py-2">{o.is_pickup ? "It was never collected" : "The parcel came back"}</summary><ActionForm action={returnOrder} hidden={{ id: o.id }} button="Close this order" buttonClass="btn btn-danger btn-sm" className="mt-2 grid gap-3" confirm={`Close order ${o.number} as ${o.is_pickup ? "not collected" : "returned"}? This cannot be undone.`}><Field label="What happened" name="reason" maxLength={200} hint="Only staff see this." /><label className="check"><input type="checkbox" name="restock" defaultChecked />The pieces can be sold again</label></ActionForm></details></>}
              {view === "done" && <p className="text-muted">{o.is_pickup ? "Collected" : "Delivered"} {o.delivered_at && formatMoment(o.delivered_at)}</p>}{view === "back" && <p className="text-muted">Came back {formatMoment(o.returned_at)}. See the order for the reason.</p>}</div>
          </li>); })}</ul></>}
      <Pager page={page} total={rows[0]?.total ?? 0} size={SIZE} path="/admin/delivery" query={{ ...f, view }} />
    </>
  );
}
