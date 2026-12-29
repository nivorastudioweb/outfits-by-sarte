import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/pick";
import { Totals } from "@/components/order-view";
import { isId } from "@/lib/admin";
import { requireStaff } from "@/lib/auth";
import type { Settings } from "@/lib/content";
import { asUser } from "@/lib/db";
import { formatDay } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { ordersForStaff } from "@/lib/orders";
import { readQuery, type Query } from "@/components/admin/ui";
export const metadata = { title: "Print" };
const kinds = { slip: "Packing slips", label: "Address labels", receipt: "Receipts" } as const;
export default async function Print({ searchParams }: { searchParams: Query }) {
  const viewer = await requireStaff(), q = await searchParams, { kind: k = "slip" } = await readQuery(searchParams, ["kind"]);
  const kind = (Object.hasOwn(kinds, k) ? k : notFound()) as keyof typeof kinds;
  const ids = (typeof q.ids === "string" ? q.ids : "").split(",").filter(isId).slice(0, 50);
  const [orders, [{ store }]] = await Promise.all([ordersForStaff(viewer.id, ids), asUser(viewer.id, (tx) => tx<{ store: Settings["store"] }[]>`select value as store from public.settings where key = 'store'`)]);
  if (!orders.length) notFound();
  const shown = kind === "label" ? orders.filter((o) => o.shipping_address) : orders;
  const due = (o: (typeof orders)[number]) => o.payment_method === "cod" && o.payment_status !== "paid";
  const From = () => <address className="text-sm not-italic"><strong>{store.name}</strong><br />{store.address.split("\n").map((l) => <span key={l} className="block">{l}</span>)}{store.phone}</address>;
  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden"><div><h1 className="text-[2.5rem] leading-none">{kinds[kind]}</h1><p className="mt-3 text-sm text-muted">{shown.length === 1 ? "1 page" : `${shown.length} pages`}. Your printer’s own settings choose the paper size.</p></div><div className="flex flex-wrap items-center gap-3">{Object.entries(kinds).filter(([key]) => key !== kind).map(([key, label]) => <Link prefetch={false} key={key} href={`/admin/print?kind=${key}&ids=${ids.join(",")}`} className="btn btn-line">{label}</Link>)}{shown.length > 0 && <PrintButton />}</div></div>
      {shown.length === 0 && <p>These orders are collected from the boutique, so they need no address label.</p>}
      {shown.map((o) => { const a = o.shipping_address; return kind === "label" ? (
        <article key={o.id} className="sheet-page mb-8 max-w-md border border-line bg-white p-7"><p className="text-sm">To</p><address className="mt-1 text-lg not-italic"><strong className="text-xl">{a!.full_name}</strong><br />{a!.line1}{a!.line2 && <><br />{a!.line2}</>}<br />{a!.city}<br />{a!.state} <strong>{a!.pincode}</strong><br />Phone {a!.phone}</address>
          <p className="my-5 border-y border-ink py-3 text-lg">{due(o) ? <>Cash on delivery: <strong>{formatPaise(o.total_paise)}</strong></> : "Paid. Collect nothing."}</p><div className="flex justify-between gap-6"><div><p className="text-sm">From</p><From /></div><p className="text-right">{o.number}<span className="block text-sm">{o.items.reduce((n, i) => n + i.quantity, 0)} pieces</span></p></div></article>
      ) : (
        <article key={o.id} className="sheet-page mb-8 max-w-3xl border border-line bg-white p-7 md:p-10"><header className="flex flex-wrap justify-between gap-6"><div><p className="font-display text-3xl">SARTÉ</p><From />{kind === "receipt" && store.gstin && <p className="text-sm">GSTIN {store.gstin}</p>}</div><div className="text-right"><h2 className="text-xl">{kind === "slip" ? "Packing slip" : "Receipt"}</h2><p>{o.number}</p><p className="text-sm">{formatDay(o.created_at)}</p></div></header>
          <div className="mt-7 border-t border-line pt-5 text-sm">{a ? <address className="not-italic"><strong>{a.full_name}</strong>, {a.phone}<br />{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</address> : <p><strong>{o.customer_name}</strong>, {o.phone}</p>}<p className="mt-1">{o.shipping_method}</p>{o.customer_note && <p className="mt-3 whitespace-pre-line">Note: {o.customer_note}</p>}</div>
          <table className="table mt-5"><thead><tr>{kind === "slip" && <th scope="col">Packed</th>}<th scope="col">Piece</th><th scope="col">SKU</th><th scope="col" className="num">Quantity</th>{kind === "receipt" && <th scope="col" className="num">Price</th>}</tr></thead><tbody>{o.items.map((i) => <tr key={i.id}>{kind === "slip" && <td><span className="block h-5 w-5 border border-ink" /></td>}<td>{i.name}<span className="block text-xs">{[i.color, i.size].filter(Boolean).join(", ")}</span></td><td className="text-xs">{i.sku}</td><td className="num">{i.quantity}</td>{kind === "receipt" && <td className="num">{formatPaise(i.unit_price_paise * i.quantity)}</td>}</tr>)}</tbody></table>
          {kind === "receipt" ? <div className="ml-auto max-w-xs"><Totals order={o} /></div> : <p className="mt-5 text-lg">{due(o) ? <>To collect: <strong>{formatPaise(o.total_paise)}</strong></> : "Paid."}</p>}</article>); })}
    </>
  );
}
