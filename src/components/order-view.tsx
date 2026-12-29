import Image from "next/image";
import Link from "next/link";
import { env } from "@/lib/env";
import { formatDay, formatMoment, statusLabel } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import type { Order } from "@/lib/orders";
import { Route, Seal } from "./graphics";
import { PayNow } from "./checkout";

export function OrderView({ order: o, children }: { order: Order; children?: React.ReactNode }) {
  const waiting = o.status === "awaiting_payment";
  const heading = waiting ? "Your order is waiting for payment" : o.status === "cancelled" ? "This order was cancelled" : o.status === "delivered" ? (o.is_pickup ? "Your order was collected" : "Your order was delivered") : o.status === "shipped" ? (o.is_pickup ? "Your order is ready to collect" : "Your order is on its way") : "Thank you. Your order is confirmed";
  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_24rem] lg:gap-20">
      <div>{!waiting && o.status !== "cancelled" && <div className="mb-6"><Seal /></div>}<p className="text-muted">Order {o.number}, {formatDay(o.created_at)}</p><h1 className="mt-2 text-3xl" data-testid="order-heading">{heading}</h1>
        <Route order={o} />
        {waiting && <div className="mt-7 grid gap-5 bg-paper p-7"><p>We are holding your pieces{o.expires_at && ` until ${formatMoment(o.expires_at)}`}. If you have just paid, this page updates as soon as the bank confirms it.</p>{env.razorpay ? <PayNow token={o.access_token} total={formatPaise(o.total_paise)} /> : <p>Online payment is not available at the moment. <Link className="link" href={`/help?order=${o.number}`}>Contact the boutique</Link></p>}</div>}
        {(o.tracking_number || o.courier || o.estimated_delivery) && o.status !== "cancelled" && <dl className="mt-7 grid gap-1 bg-paper p-7">{o.courier && <div><dt className="inline text-muted">Sent with </dt><dd className="inline">{o.courier}</dd></div>}{o.tracking_number && <div><dt className="inline text-muted">Tracking number </dt><dd className="inline">{o.tracking_url ? <a href={o.tracking_url} className="link" target="_blank" rel="noreferrer">{o.tracking_number}</a> : o.tracking_number}</dd></div>}{o.estimated_delivery && <div><dt className="inline text-muted">Expected by </dt><dd className="inline">{formatDay(o.estimated_delivery)}</dd></div>}</dl>}
        <h2 className="mt-12 mb-5 text-xl">Progress</h2><ol className="border-l border-champagne">{[...o.events].reverse().map((e) => <li key={e.id} className="relative pb-6 pl-6 before:absolute before:top-2 before:-left-1 before:h-2 before:w-2 before:bg-champagne last:pb-0"><p>{e.message}</p><p className="text-sm text-muted">{formatMoment(e.created_at)}</p></li>)}</ol>
        <div className="mt-10 grid justify-items-start gap-3">{children}<Link href={`/help?order=${o.number}`} className="link text-sm">Get help with this order</Link></div></div>
      <aside className="self-start border border-line p-7"><h2 className="text-xl">Summary</h2><ul className="mt-5 grid gap-4">{o.items.map((i) => <li key={i.id} className="flex gap-4 text-sm"><span className="relative block aspect-[4/5] w-16 flex-none bg-paper">{i.image && <Image src={i.image} alt="" fill sizes="4rem" className="object-cover" />}</span><span className="flex-1">{i.slug ? <Link href={`/products/${i.slug}`} className="hover:underline">{i.name}</Link> : i.name}<span className="block text-muted">{[i.color, i.size, `Quantity ${i.quantity}`].filter(Boolean).join(", ")}</span></span><span className="tabular-nums">{formatPaise(i.unit_price_paise * i.quantity)}</span></li>)}</ul>
        <Totals order={o} />
        <div className="mt-6 border-t border-line pt-5 text-sm"><h3 className="text-lg">{o.shipping_method}</h3>{o.shipping_address && <address className="mt-1 not-italic">{o.shipping_address.full_name}<br />{o.shipping_address.line1}{o.shipping_address.line2 && <><br />{o.shipping_address.line2}</>}<br />{o.shipping_address.city} {o.shipping_address.pincode}<br />{o.shipping_address.state}</address>}</div></aside>
    </div>
  );
}
export function Totals({ order: o }: { order: Order }) {
  return <dl className="mt-6 grid gap-2 border-t border-line pt-5 [&>div]:flex [&>div]:justify-between"><div><dt>Subtotal</dt><dd className="tabular-nums">{formatPaise(o.subtotal_paise)}</dd></div>{o.discount_paise > 0 && <div><dt>Discount, {o.discount_code}</dt><dd className="tabular-nums">−{formatPaise(o.discount_paise)}</dd></div>}<div><dt>{o.is_pickup ? "Pickup" : "Delivery"}</dt><dd className="tabular-nums">{o.shipping_paise ? formatPaise(o.shipping_paise) : "Free"}</dd></div>{o.tax_paise > 0 && <div><dt>{o.tax_inclusive ? "Tax included" : "Tax"}</dt><dd className="tabular-nums">{formatPaise(o.tax_paise)}</dd></div>}<div className="text-lg font-medium"><dt>Total</dt><dd className="tabular-nums">{formatPaise(o.total_paise)}</dd></div>{o.refunded_paise > 0 && <div><dt>Refunded</dt><dd className="tabular-nums">{formatPaise(o.refunded_paise)}</dd></div>}<div className="text-sm text-muted"><dt>{statusLabel[o.payment_method]}</dt><dd>{statusLabel[o.payment_status]}</dd></div></dl>;
}
