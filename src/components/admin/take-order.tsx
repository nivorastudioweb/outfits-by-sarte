"use client";
import Link from "next/link";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { takeOrder } from "@/actions/admin";
import { INDIAN_STATES } from "@/lib/format";
import { formatPaise } from "@/lib/money";
import { Field } from "../forms";
import { ActionForm } from "./form";

type Option = { id: string; name: string; color: string; size: string; stock: number; price: number };
export function TakeOrder({ options, methods }: { options: Option[]; methods: { id: string; name: string; is_pickup: boolean; fee_paise: number }[] }) {
  const [lines, setLines] = useState([{ key: 0, id: "", quantity: 1 }]);
  const [method, setMethod] = useState(methods[0]?.id ?? "");
  // Sent with the form, so pressing the button twice still makes one order.
  const [key] = useState(() => crypto.randomUUID());
  const pickup = methods.find((m) => m.id === method)?.is_pickup;
  const change = (i: number, next: Partial<(typeof lines)[0]>) => setLines((all) => all.map((l, j) => (j === i ? { ...l, ...next } : l)));
  const total = lines.reduce((n, l) => n + (options.find((o) => o.id === l.id)?.price ?? 0) * l.quantity, 0);
  if (!options.length) return <p className="border border-line bg-white p-7">Nothing is for sale yet. <Link href="/admin/products" className="link">Publish a piece with stock first.</Link></p>;
  if (!methods.length) return <p className="border border-line bg-white p-7">No delivery method is switched on. A manager can add one under <Link href="/admin/content/delivery" className="link">Delivery methods</Link>.</p>;
  const box = "grid gap-5 border border-line bg-white p-5 md:p-7";
  return (
    <ActionForm action={takeOrder} hidden={{ key }} button="Place this order" pending="Placing…" className="grid max-w-3xl gap-6">
      <section className={box}><h2 className="text-xl">Pieces</h2>
        <ul className="grid gap-4">{lines.map((l, i) => { const o = options.find((x) => x.id === l.id); return (
          <li key={l.key} className="enter flex flex-wrap items-end gap-3"><div className="field min-w-56 flex-1"><label htmlFor={`v${l.key}`}>Piece {i + 1}</label><select id={`v${l.key}`} name="variant" className="input" value={l.id} onChange={(e) => change(i, { id: e.target.value, quantity: 1 })}><option value="">Choose</option>{options.map((x) => <option key={x.id} value={x.id}>{x.name}{[x.color, x.size].some(Boolean) && `, ${[x.color, x.size].filter(Boolean).join(" ")}`}, {formatPaise(x.price)}, {x.stock} left</option>)}</select></div>
            <div className="field w-24"><label htmlFor={`q${l.key}`}>Quantity</label><input id={`q${l.key}`} name="quantity" type="number" min={1} max={Math.min(10, o?.stock ?? 10)} className="input" value={l.quantity} onChange={(e) => change(i, { quantity: Number(e.target.value) })} /></div>
            <button type="button" className="icon-btn" disabled={lines.length === 1} aria-label={`Remove piece ${i + 1}`} onClick={() => setLines((all) => all.filter((x) => x !== l))}><Trash2 size={18} strokeWidth={1.5} /></button></li>); })}</ul>
        <div className="flex flex-wrap items-center justify-between gap-4"><button type="button" className="btn btn-line btn-sm" onClick={() => setLines((all) => [...all, { key: Math.max(...all.map((l) => l.key)) + 1, id: "", quantity: 1 }])}>Add another piece</button><p>Pieces: <strong className="tabular-nums">{formatPaise(total || 0)}</strong></p></div></section>
      <section className={box}><h2 className="text-xl">Customer</h2><Field label="Full name" name="name" /><div className="grid gap-5 sm:grid-cols-2"><Field label="Phone" name="phone" type="tel" /><Field label="Email" name="email" type="email" hint="They can follow the order with it." /></div></section>
      <section className={box}><h2 className="text-xl">How they receive it</h2><div className="field"><label htmlFor="method">Delivery method</label><select id="method" name="method" className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{methods.map((m) => <option key={m.id} value={m.id}>{m.name}{m.fee_paise ? `, ${formatPaise(m.fee_paise)}` : ", free"}</option>)}</select></div>
        {!pickup && <><Field label="House number and street" name="line1" /><Field label="Area or landmark (optional)" name="line2" /><div className="grid gap-5 sm:grid-cols-3"><Field label="Town or city" name="city" /><Field label="PIN code" name="pincode" inputMode="numeric" maxLength={6} /><Field label="State" as="select" name="state" defaultValue="Jammu and Kashmir">{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</Field></div></>}
        <Field label="Note (optional)" as="textarea" name="note" maxLength={500} /></section>
    </ActionForm>
  );
}
