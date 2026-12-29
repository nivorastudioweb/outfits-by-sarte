import { MapPin, MessageCircle, Phone } from "lucide-react";
import { couldNotDeliver, handOver } from "@/actions/admin";
import { ActionForm } from "@/components/admin/form";
import { Field } from "@/components/forms";
import { requireStaff } from "@/lib/auth";
import { mapsUrl } from "@/lib/client-links";
import { asUser } from "@/lib/db";
import { formatDay, formatMoment } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import type { Address } from "@/lib/orders";

export default async function MyDeliveries() {
  const viewer = await requireStaff("delivery");
  const rows = await asUser(viewer.id, (tx) => tx`select *, estimated_delivery::text as due from private.my_deliveries()`);
  const out = rows.filter((r) => r.status === "shipped"), done = rows.filter((r) => r.status === "delivered"), cash = done.reduce((n, r) => n + r.collect_paise, 0);
  const big = "btn btn-line flex-1 flex-col gap-1! py-3! normal-case tracking-normal!";
  return (
    <>
      <h1 className="text-[2.5rem] leading-none">{out.length === 0 ? "Nothing to deliver" : out.length === 1 ? "1 parcel to deliver" : `${out.length} parcels to deliver`}</h1>
      <p className="mt-3 text-sm text-muted">{out.length ? "Tap a button to call, message or open the map." : "New parcels appear here as soon as the boutique gives them to you."}</p>
      <ul className="stagger mt-7 grid gap-5">{out.map((r) => { const a = r.address as Address; return (
        <li key={r.id} className="border border-line bg-white p-5"><p className="flex justify-between gap-4 text-sm text-muted"><span>{r.number}, {r.pieces} {Number(r.pieces) === 1 ? "piece" : "pieces"}</span>{r.due && <span>By {formatDay(r.due)}</span>}</p>
          <h2 className="mt-3 text-xl">{r.customer_name}</h2><address className="mt-1 not-italic">{a.line1}{a.line2 && <><br />{a.line2}</>}<br />{a.city} {a.pincode}</address>{r.note && <p className="mt-3 border-l-2 border-champagne pl-3 text-sm whitespace-pre-line">{r.note}</p>}
          <p className={`mt-4 px-4 py-3 ${r.collect_paise ? "bg-wine text-lg text-white" : "bg-mist text-sm"}`}>{r.collect_paise ? <>Collect <strong>{formatPaise(r.collect_paise)}</strong></> : "Already paid. Collect nothing."}</p>
          {r.last_attempt && <p className="mt-3 text-sm text-red">Tried {Number(r.attempts) === 1 ? "once" : `${r.attempts} times`}. {r.last_attempt.replace(/^We tried to deliver your order and could not\. /, "")}</p>}
          <div className="mt-4 flex gap-2"><a href={`tel:${r.phone}`} className={big}><Phone size={18} aria-hidden="true" />Call</a><a href={`https://wa.me/${r.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}`} target="_blank" rel="noreferrer" className={big}><MessageCircle size={18} aria-hidden="true" />WhatsApp</a><a href={mapsUrl(a)} target="_blank" rel="noreferrer" className={big}><MapPin size={18} aria-hidden="true" />Map</a></div>
          <ActionForm action={handOver} hidden={{ id: r.id }} button="Delivered" pending="Saving…" buttonClass="btn w-full" className="mt-5 grid gap-3 [&>div:last-of-type]:grid" confirm={r.collect_paise ? `Did you receive ${formatPaise(r.collect_paise)} from ${r.customer_name}?` : `Did you hand this parcel to ${r.customer_name}?`}><Field label="Who took it (optional)" name="receiver" maxLength={120} placeholder="If it was somebody else" /></ActionForm>
          <details className="mt-3"><summary className="link inline-block list-none py-3 text-sm">I could not deliver it</summary><ActionForm action={couldNotDeliver} hidden={{ id: r.id }} button="Save" buttonClass="btn btn-line" className="mt-2 grid gap-4"><Field label="What happened" as="select" name="reason"><option value="">Choose</option><option>Nobody was there.</option><option>The phone was not answered.</option><option>The address could not be found.</option><option>The customer asked for another day.</option><option>The parcel was refused.</option></Field></ActionForm></details>
        </li>); })}</ul>
      {done.length > 0 && <section className="mt-12"><h2 className="text-xl">Delivered in the last day</h2>{cash > 0 && <p className="mt-2">Cash to hand in: <strong>{formatPaise(cash)}</strong></p>}<ul className="mt-4 divide-y divide-line border-y border-line text-sm">{done.map((r) => <li key={r.id} className="flex justify-between gap-4 py-3"><span>{r.number}, {r.customer_name}</span><span className="text-muted">{formatMoment(r.delivered_at)}</span></li>)}</ul></section>}
    </>
  );
}
