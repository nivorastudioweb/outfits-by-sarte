import { Check, House, Package, PackageCheck, Store, Truck } from "lucide-react";
import type { Order } from "@/lib/orders";

/** A boutique seal that draws itself once an order is in. */
export function Seal() {
  return (
    <svg className="seal" viewBox="0 0 84 84" fill="none" stroke="currentColor" aria-hidden="true">
      <circle className="teeth" cx="42" cy="42" r="39" strokeWidth="2" strokeDasharray="6 5.14" strokeLinecap="round" />
      <circle className="ring" cx="42" cy="42" r="31" strokeWidth="1.2" pathLength={1} />
      <path className="tick" d="M29 43.5 L38.5 53 L56 32" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
    </svg>
  );
}
/** An empty hanger, for an empty bag and a page that is not there. */
export function Hanger() {
  return <svg className="hanger" viewBox="0 0 96 62" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M41 12a7 7 0 1 1 9.5 6.5C48.6 19.300 48 20.500 48 22.500V26" /><path d="M48 26 L88 50c4 2.500 2.500 8-2 8H10c-4.500 0-6-5.500-2-8Z" /></svg>;
}
/** Where the order is. Every step comes from what the boutique has recorded. */
export function Route({ order: o }: { order: Order }) {
  if (o.status === "awaiting_payment" || o.status === "cancelled") return null;
  const steps = o.is_pickup
    ? [{ label: "Confirmed", Icon: Check }, { label: "Packed", Icon: Package }, { label: "Ready to collect", Icon: Store }, { label: "Collected", Icon: PackageCheck }]
    : [{ label: "Confirmed", Icon: Check }, { label: "Packed", Icon: Package }, { label: "On its way", Icon: Truck }, { label: "Delivered", Icon: House }];
  const now = o.status === "delivered" ? 3 : o.status === "shipped" ? 2 : o.packed_at ? 1 : 0;
  return <ol className="route mt-9" aria-label="Where your order is">{steps.map(({ label, Icon }, i) => <li key={label} className={`${i <= now ? "is-done" : ""}${i === now ? " is-now" : ""}`} style={{ "--i": i } as React.CSSProperties} aria-current={i === now ? "step" : undefined}><span className="dot"><Icon size={17} strokeWidth={1.6} aria-hidden="true" /></span>{label}{i < now && <span className="sr-only">, done</span>}</li>)}</ol>;
}
/** Flecks of gold thread that rise and sway through a dark section. */
export function Motes({ n = 16 }: { n?: number }) {
  return <div className="motes" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} style={{ "--x": `${(i * 61 + 7) % 100}%`, "--s": `${2 + (i % 4)}px`, "--t": `${11 + ((i * 7) % 10)}s`, "--d": `${-((i * 37) % 20)}s`, "--w": `${(i % 2 ? 1 : -1) * (18 + ((i * 13) % 40))}px` } as React.CSSProperties} />)}</div>;
}
/** Paisleys, the motif of Kashmiri shawls, drawn in thread and drifting in the empty part of a section. */
export function Paisleys({ side }: { side: "left" | "right" }) {
  return <div className={`paisleys paisleys-${side}`} aria-hidden="true">{[0, 1, 2].map((i) => <span key={i}><svg viewBox="0 0 60 84" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round"><path d="M30 80C11 78 4 60 13 45C22 30 41 27 37 6C53 20 58 42 51 60C46 73 40 80 30 80Z" pathLength={1} /><path d="M30 71C18 69 14 58 20 48C26 39 39 36 41 24C48 36 49 47 44 58C41 66 37 71 30 71Z" strokeDasharray="3 3.5" /><circle cx="31" cy="55" r="1.4" />{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="31" cy="50" rx="2" ry="3.2" transform={`rotate(${a} 31 55)`} />)}</svg></span>)}</div>;
}
