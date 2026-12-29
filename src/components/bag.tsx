"use client";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import type { BagLine } from "@/lib/bag";
import { formatPaise } from "@/lib/money";
import { Hanger } from "./graphics";
import { CloseButton, Dialog } from "./dialog";
import { useStore } from "./store";

export function Stepper({ value, max, onChange, disabled, label }: { value: number; max: number; onChange: (n: number) => void; disabled?: boolean; label: string }) {
  return (
    <div className="inline-flex items-center border border-line" role="group" aria-label={label}>
      <button type="button" className="icon-btn disabled:text-line" disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} aria-label="One fewer"><Minus size={16} /></button>
      <span className="min-w-6 text-center tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className="icon-btn disabled:text-line" disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="One more"><Plus size={16} /></button>
    </div>
  );
}

export function BagLines({ lines }: { lines: BagLine[] }) {
  const { change, busy } = useStore();
  return (
    <ul className="divide-y divide-line">
      {lines.map((l) => (
        <li key={l.variant_id} className="enter flex gap-4 py-5">
          <Link href={`/products/${l.slug}`} className="relative block aspect-[4/5] w-24 flex-none bg-paper">{l.image && <Image src={l.image} alt={l.alt} fill sizes="6rem" className="object-cover" />}</Link>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex justify-between gap-3"><Link href={`/products/${l.slug}`} className="hover:underline">{l.name}</Link><span className="tabular-nums">{formatPaise(l.unit * l.quantity)}</span></div>
            {(l.color || l.size) && <p className="text-sm text-muted">{[l.color, l.size].filter(Boolean).join(", ")}</p>}
            {!l.available && <p className="error">{l.stock < 1 ? "Sold out. Remove it to continue." : `Only ${l.stock} left. Lower the quantity to continue.`}</p>}
            <div className="mt-auto flex items-center justify-between pt-2">
              <Stepper value={l.quantity} max={Math.min(10, Math.max(l.stock, 1))} disabled={busy} onChange={(n) => change(l.variant_id, n)} label={`Quantity of ${l.name}`} />
              <button type="button" className="link py-2 text-sm" disabled={busy} onClick={() => change(l.variant_id, 0)}>Remove<span className="sr-only"> {l.name}</span></button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function BagDrawer() {
  const { bag, bagOpen, setBagOpen } = useStore();
  const close = () => setBagOpen(false);
  return (
    <Dialog open={bagOpen} onClose={close} label="Your bag" className="drawer">
      <div className="flex h-18 flex-none items-center justify-between border-b border-line px-5"><h2 className="text-xl">Your bag</h2><CloseButton onClick={close} label="Close bag" /></div>
      {bag.lines.length === 0 ? (
        <div className="grid flex-1 place-content-center justify-items-center gap-5 p-8 text-center"><Hanger /><p>Nothing here yet.</p><Link href="/shop" className="btn" onClick={close}>Browse the shop</Link></div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-5"><BagLines lines={bag.lines} /></div>
          <div className="grid gap-3 border-t border-line p-5">
            <p className="flex justify-between text-lg"><span>Subtotal</span><span className="tabular-nums">{formatPaise(bag.subtotal)}</span></p>
            <p className="hint">Delivery is worked out at checkout.</p>
            <Link href="/checkout" className="btn" onClick={close}>Check out</Link>
            <Link href="/bag" className="link justify-self-center py-2 text-sm" onClick={close}>View bag</Link>
          </div>
        </>
      )}
    </Dialog>
  );
}
