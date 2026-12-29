import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { addNote, clearAttention, refundOrder, returnOrder, saveTracking, setOrderStatus } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { PageHead, Panel, Pill } from "@/components/admin/ui";
import { Totals } from "@/components/order-view";
import { Field } from "@/components/forms";
import { allows, requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";
import { formatMoment } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { orderForStaff } from "@/lib/orders";
export const metadata = { title: "Order" };
const steps: Record<string, string[]> = { awaiting_payment: ["cancelled"], confirmed: ["processing", "shipped", "cancelled"], processing: ["shipped", "cancelled"], shipped: ["delivered"] };
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireStaff();
  const o = await orderForStaff(viewer.id, (await params).id);
  if (!o) notFound();
  const { payments, refunds, emails, carrier } = await asUser(viewer.id, async (tx) => ({
    payments: await tx`select id, provider_order_id, provider_payment_id, amount_paise, status, failure_reason, updated_at from public.payments where order_id = ${o.id} order by created_at`,
    refunds: await tx`select r.id, r.amount_paise, r.status, r.reason, r.provider_refund_id, r.created_at from public.refunds r join public.payments p on p.id = r.payment_id where p.order_id = ${o.id} order by r.created_at`,
    emails: await tx`select id, template, status, error, created_at from public.email_log where order_id = ${o.id} order by id`,
    carrier: o.assigned_to ? (await tx`select coalesce(nullif(full_name, ''), email) as name from public.profiles where id = ${o.assigned_to}`)[0]?.name as string | undefined : undefined,
  }));
  const label = (s: string) => (s === "shipped" ? (o.is_pickup ? "Ready to collect" : "Mark as shipped") : s === "delivered" ? (o.is_pickup ? "Mark as collected" : "Mark as delivered") : s === "processing" ? "Start preparing" : "Cancel order");
  const paid = payments.filter((p) => p.status === "paid").reduce((n, p) => n + p.amount_paise, 0);
  const left = paid - refunds.filter((r) => r.status !== "failed").reduce((n, r) => n + r.amount_paise, 0);
  const a = o.shipping_address;
  return (
    <>
      <PageHead title={`Order ${o.number}`} back={["/admin/orders", "All orders"]} note={<>Placed {formatMoment(o.created_at)}. <Pill status={o.returned_at ? "returned" : o.status} /> <Pill status={o.payment_status} /></>}><div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">{(["slip", "label", "receipt"] as const).filter((k) => k !== "label" || a).map((k) => <Link key={k} prefetch={false} href={`/admin/print?kind=${k}&ids=${o.id}`} target="_blank" className="link py-2">{{ slip: "Packing slip", label: "Address label", receipt: "Receipt" }[k]}</Link>)}<Link prefetch={false} href={`/order/${o.access_token}`} className="link py-2" target="_blank">See what the customer sees</Link></div></PageHead>
      {o.needs_attention && <div className="mb-6 border border-red bg-white p-5"><p className="mb-3 font-medium text-red">{o.needs_attention}</p><ActionForm action={clearAttention} hidden={{ id: o.id }} button="Mark as dealt with" buttonClass="btn btn-line btn-sm" className="grid gap-3" /></div>}
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="grid content-start gap-6">
          <Panel title="Pieces"><ul className="grid gap-4">{o.items.map((i) => <li key={i.id} className="flex gap-4 text-sm"><span className="relative block aspect-[4/5] w-14 flex-none bg-paper">{i.image && <Image src={i.image} alt="" fill sizes="4rem" className="object-cover" />}</span><span className="flex-1">{i.product_id ? <Link prefetch={false} href={`/admin/products/${i.product_id}`} className="hover:underline">{i.name}</Link> : i.name}<span className="block text-muted">{[i.color, i.size, `SKU ${i.sku}`].filter(Boolean).join(", ")}</span></span><span className="text-right tabular-nums">{i.quantity} × {formatPaise(i.unit_price_paise)}</span></li>)}</ul><Totals order={o} /></Panel>
          {steps[o.status] && <Panel title="Next step"><div className="flex flex-wrap items-start gap-3">{steps[o.status].map((s) => <ActionForm key={s} action={setOrderStatus} hidden={{ id: o.id, status: s }} button={label(s)} pending="Updating…" className="grid gap-3" buttonClass={`btn btn-sm ${s === "cancelled" ? "btn-danger" : s === steps[o.status][0] ? "" : "btn-line"}`} confirm={s === "cancelled" ? `Cancel order ${o.number}? The pieces go back into stock and the customer is told. This cannot be undone.` : undefined} />)}</div><p className="hint mt-4">The customer is emailed when an order is shipped, delivered or cancelled.</p></Panel>}
          {!["cancelled", "awaiting_payment"].includes(o.status) && !o.is_pickup && <Panel title="Delivery details"><ActionForm action={saveTracking} hidden={{ id: o.id }} button="Save delivery details" className="grid gap-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Courier" name="courier" defaultValue={o.courier} maxLength={80} /><Field label="Tracking number" name="tracking_number" defaultValue={o.tracking_number} maxLength={80} /><Field label="Tracking link" name="tracking_url" type="url" defaultValue={o.tracking_url} hint="From the courier’s own site." /><Field label="Expected by" name="estimated_delivery" type="date" defaultValue={o.estimated_delivery ?? ""} /></div></ActionForm></Panel>}
          {o.status === "shipped" && <Panel title={o.is_pickup ? "Never collected?" : "Did it come back?"}><details><summary className="link inline-block list-none py-2 text-sm">{o.is_pickup ? "Close it as not collected" : "Record that the parcel came back"}</summary><ActionForm action={returnOrder} hidden={{ id: o.id }} button="Close this order" buttonClass="btn btn-danger btn-sm" className="mt-3 grid gap-4" confirm={`Close order ${o.number}? This cannot be undone.`}><Field label="What happened" name="reason" maxLength={200} hint="Only staff see this." /><label className="check"><input type="checkbox" name="restock" defaultChecked />The pieces can be sold again</label></ActionForm></details></Panel>}
          <Panel title="History"><ActionForm key={o.events.length} action={addNote} hidden={{ id: o.id }} button="Add note" buttonClass="btn btn-line btn-sm" className="mb-6 grid gap-3"><Field label="Note for staff" name="note" maxLength={1000} hint="The customer never sees it." /></ActionForm><ol className="grid gap-3 text-sm">{[...o.events].reverse().map((e) => <li key={e.id} className="flex justify-between gap-6"><span>{e.message}{!e.customer_visible && <span className="text-muted"> Staff only.</span>}</span><span className="flex-none text-muted">{formatMoment(e.created_at)}</span></li>)}</ol></Panel>
        </div>
        <div className="grid content-start gap-6">
          <Panel title="Customer"><p className="font-medium">{o.customer_name}</p><p className="text-sm"><a href={`mailto:${o.email}`} className="link">{o.email}</a><br /><a href={`tel:${o.phone}`} className="link">{o.phone}</a></p>{o.user_id ? <p className="mt-3 text-sm"><Link prefetch={false} className="link" href={`/admin/customers/${o.user_id}`}>Customer record</Link></p> : <p className="mt-3 text-sm text-muted">Ordered as a guest.</p>}
            {carrier && <p className="mt-3 text-sm">Carried by {carrier}.</p>}<h3 className="mt-5 text-lg">{o.shipping_method}</h3>{a && <address className="text-sm not-italic">{a.full_name}, {a.phone}<br />{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{a.city} {a.pincode}<br />{a.state}</address>}{o.customer_note && <p className="mt-4 border-l-2 border-champagne pl-3 text-sm whitespace-pre-line">{o.customer_note}</p>}</Panel>
          <Panel title="Payment">
            {o.payment_method === "cod" ? <p className="text-sm">Cash on delivery. It counts as paid when you mark the order {o.is_pickup ? "collected" : "delivered"}.</p> : payments.length === 0 ? <p className="text-sm text-muted">No payment attempt yet.</p> : <ul className="grid gap-3 text-sm">{payments.map((p) => <li key={p.id}><Pill status={p.status} label={p.status === "created" ? "Started" : undefined} /> {formatPaise(p.amount_paise)}<span className="block text-xs break-all text-muted">Razorpay {p.provider_payment_id ?? p.provider_order_id}</span>{p.failure_reason && <span className="error block">{p.failure_reason}</span>}</li>)}</ul>}
            {refunds.length > 0 && <><h3 className="mt-5 text-lg">Refunds</h3><ul className="mt-2 grid gap-2 text-sm">{refunds.map((r) => <li key={r.id}><Pill status={r.status} /> {formatPaise(r.amount_paise)}<span className="block text-xs text-muted">{r.reason}, {formatMoment(r.created_at)}</span></li>)}</ul></>}
            {left > 0 && allows(viewer.role, "manager") && <details className="mt-5"><summary className="link inline-block list-none py-2 text-sm">Refund this payment</summary><ActionForm key={left} action={refundOrder} hidden={{ id: o.id }} button="Send refund" pending="Sending…" className="mt-3 grid gap-4" buttonClass="btn btn-danger btn-sm" confirm="Send this refund through Razorpay? It cannot be undone."><Field label="Amount in rupees" name="amount" inputMode="decimal" defaultValue={String(left / 100)} hint={`Up to ${formatPaise(left)}.`} /><Field label="Reason" name="reason" maxLength={300} hint="Only staff see this." /></ActionForm></details>}
          </Panel>
          <Panel title="Emails">{emails.length ? <ul className="grid gap-2 text-sm">{emails.map((e) => <li key={e.id}>{e.template[0].toUpperCase() + e.template.slice(1)}: {e.status === "sent" ? "sent" : e.status === "failed" ? <span className="text-red">failed</span> : <span className="text-muted">not sent, email is not set up</span>}<span className="text-muted">, {formatMoment(e.created_at)}</span></li>)}</ul> : <p className="text-sm text-muted">None yet.</p>}</Panel>
        </div>
      </div>
    </>
  );
}
