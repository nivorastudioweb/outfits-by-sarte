"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { cancelUnpaidOrder, checkCode, confirmPayment, placeOrder, retryPayment } from "@/actions/shop";
import type { Bag } from "@/lib/bag";
import { formatPaise, orderTotals, type ShippingMethod, type TaxSettings } from "@/lib/money";
import type { Address, PaymentStart } from "@/lib/orders";
import { AddressFields, Field } from "./forms";
import { useStore } from "./store";

type Result = "paid" | "dismissed" | "unconfirmed";
type RazorpayWindow = { open: () => void };
declare global { interface Window { Razorpay?: new (options: object) => RazorpayWindow } }

/** Loads Razorpay's own payment window. Card and UPI details are entered there and never reach this site. */
async function pay(p: PaymentStart): Promise<Result> {
  if (!window.Razorpay) await new Promise<void>((resolve, reject) => { const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => resolve(); s.onerror = () => reject(new Error("blocked")); document.head.append(s); });
  return new Promise((resolve) => {
    new window.Razorpay!({
      key: p.keyId, order_id: p.providerOrderId, amount: p.amount, currency: "INR", name: "Outfits by SARTÉ", description: `Order ${p.number}`,
      prefill: { name: p.name, email: p.email, contact: p.phone }, theme: { color: "#451d2b" },
      handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => { const { ok } = await confirmPayment(r).catch(() => ({ ok: false })); resolve(ok ? "paid" : "unconfirmed"); },
      modal: { ondismiss: () => resolve("dismissed") },
    }).open();
  });
}

export function Checkout({ bag, methods, tax, online, cod, viewer, addresses, terms }: { bag: Bag; methods: ShippingMethod[]; tax: TaxSettings; online: boolean; cod: boolean; viewer: { name: string; email: string; phone: string } | null; addresses: (Address & { id: string })[]; terms: boolean }) {
  const router = useRouter();
  const { toast } = useStore();
  const [methodId, setMethod] = useState(methods[0].id);
  const [payment, setPayment] = useState<"online" | "cod">(online ? "online" : "cod");
  const [saved, setSaved] = useState(addresses[0]?.id ?? "new");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const method = methods.find((m) => m.id === methodId) ?? methods[0];
  const [coupon, setCoupon] = useState<{ code: string; discount: number; for: number } | null>(null);
  // The bag can change in the drawer after a code was checked, so a stale amount is never shown.
  const discount = coupon?.for === bag.subtotal ? coupon.discount : 0;
  const totals = orderTotals(bag.subtotal, method, tax, discount);
  const blocked = bag.lines.some((l) => !l.available);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setErrors({}); setMessage("");
    const f = new FormData(event.currentTarget), get = (k: string) => String(f.get(k) ?? "");
    const chosen = addresses.find((a) => a.id === saved);
    const address = method.is_pickup ? null : chosen ? { full_name: chosen.full_name, phone: chosen.phone, line1: chosen.line1, line2: chosen.line2, city: chosen.city, state: chosen.state, pincode: chosen.pincode }
      : { full_name: get("address.full_name"), phone: get("address.phone"), line1: get("address.line1"), line2: get("address.line2"), city: get("address.city"), state: get("address.state"), pincode: get("address.pincode") };
    // One key per attempt: a double click or dropped connection cannot create a second order.
    key.current ||= crypto.randomUUID();
    try {
      const result = await placeOrder({ key: key.current, email: get("email"), phone: get("phone"), name: get("name"), method: method.id, payment, note: get("note"), expected_total: totals.total, code: discount ? coupon!.code : "", address });
      if ("error" in result) {
        key.current = ""; setErrors(result.errors ?? {}); setMessage(result.error); setBusy(false);
        if (result.refresh) router.refresh();
        requestAnimationFrame(() => (form.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? form.current?.querySelector<HTMLElement>("[data-message]"))?.focus());
        return;
      }
      if (result.payment) await pay(result.payment).catch(() => toast("The payment window could not be opened. You can try again below.", true));
      router.push(`/order/${result.token}`);
    } catch { setMessage("That did not reach the store. Check your connection and try again. You will not be charged twice."); setBusy(false); }
  }

  const box = "flex cursor-pointer items-start gap-4 border border-line p-4 has-checked:border-wine has-checked:bg-mist has-focus-visible:outline-2 has-focus-visible:outline-wine";
  return (
    <form ref={form} onSubmit={submit} noValidate className="wrap grid gap-12 pt-14 lg:grid-cols-[1fr_26rem] lg:gap-20">
      <div className="grid content-start gap-12">
        <div><h1 className="text-3xl">Checkout</h1>{!viewer && <p className="mt-4">Have an account? <Link href="/login?next=/checkout" className="link">Sign in</Link> to use your saved addresses.</p>}</div>
        <section className="grid gap-5" aria-labelledby="c1"><h2 id="c1" className="text-xl">Your details</h2>
          <Field label="Full name" name="name" autoComplete="name" defaultValue={viewer?.name} error={errors.name} />
          <div className="grid gap-5 sm:grid-cols-2"><Field label="Email" name="email" type="email" autoComplete="email" defaultValue={viewer?.email} error={errors.email} hint="For your order confirmation." /><Field label="Phone" name="phone" type="tel" autoComplete="tel" defaultValue={viewer?.phone} error={errors.phone} /></div></section>
        <fieldset className="grid gap-3"><legend className="mb-4 font-display text-xl">Delivery</legend>{methods.map((m) => { const fee = orderTotals(bag.subtotal, m, tax).shipping; return (
          <label key={m.id} className={box}><input type="radio" name="method" className="mt-1 h-4 w-4 accent-wine" checked={method.id === m.id} onChange={() => setMethod(m.id)} /><span className="flex-1"><span className="block font-medium">{m.name}</span>{(m.description || m.max_days !== null) && <span className="block text-sm text-muted">{[m.description, m.max_days !== null && `${m.min_days !== null && m.min_days !== m.max_days ? `${m.min_days} to ` : ""}${m.max_days} days`].filter(Boolean).join(". ")}</span>}</span><span>{fee ? formatPaise(fee) : "Free"}</span></label>); })}</fieldset>
        {!method.is_pickup && <fieldset className="grid gap-5"><legend className="mb-4 font-display text-xl">Address</legend>
          {addresses.length > 0 && <div className="grid gap-3">{addresses.map((a) => <label key={a.id} className={box}><input type="radio" name="saved" className="mt-1 h-4 w-4 accent-wine" checked={saved === a.id} onChange={() => setSaved(a.id)} /><span className="text-sm"><span className="block text-base font-medium">{a.full_name}</span>{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(", ")}</span></label>)}<label className={box}><input type="radio" name="saved" className="mt-1 h-4 w-4 accent-wine" checked={saved === "new"} onChange={() => setSaved("new")} />Use a different address</label></div>}
          {saved === "new" && <AddressFields prefix="address." value={(k) => (k === "full_name" ? viewer?.name ?? "" : k === "phone" ? viewer?.phone ?? "" : "")} error={(k) => errors[`address.${k}`]} />}</fieldset>}
        <fieldset className="grid gap-3"><legend className="mb-4 font-display text-xl">Payment</legend>
          {online && <label className={box}><input type="radio" name="payment" className="mt-1 h-4 w-4 accent-wine" checked={payment === "online"} onChange={() => setPayment("online")} /><span><span className="block font-medium">Pay online</span><span className="text-sm text-muted">UPI, card or net banking, in Razorpay’s secure window.</span></span></label>}
          {cod && <label className={box}><input type="radio" name="payment" className="mt-1 h-4 w-4 accent-wine" checked={payment === "cod"} onChange={() => setPayment("cod")} /><span><span className="block font-medium">{method.is_pickup ? "Pay at the boutique" : "Cash on delivery"}</span><span className="text-sm text-muted">Pay when you receive your order.</span></span></label>}</fieldset>
        <Field label="Note for the boutique (optional)" name="note" as="textarea" maxLength={500} error={errors.note} />
      </div>
      <aside className="self-start bg-paper p-7 lg:sticky lg:top-24" aria-label="Order summary"><div className="flex items-baseline justify-between"><h2 className="text-xl">Your order</h2><Link href="/bag" className="link text-sm">Edit bag</Link></div>
        <ul className="mt-5 grid gap-4">{bag.lines.map((l) => <li key={l.variant_id} className="flex gap-4 text-sm"><span className="relative block aspect-[4/5] w-16 flex-none bg-white">{l.image && <Image src={l.image} alt="" fill sizes="4rem" className="object-cover" />}</span><span className="flex-1">{l.name}<span className="block text-muted">{[l.color, l.size, `Quantity ${l.quantity}`].filter(Boolean).join(", ")}</span>{!l.available && <span className="error block">Not enough stock. Edit your bag.</span>}</span><span className="tabular-nums">{formatPaise(l.unit * l.quantity)}</span></li>)}</ul>
        <CodeBox applied={discount ? coupon!.code : ""} onChange={(c) => setCoupon(c && { ...c, for: bag.subtotal })} />
        <dl className="mt-6 grid gap-2 border-t border-line pt-5 [&>div]:flex [&>div]:justify-between"><div><dt>Subtotal</dt><dd className="tabular-nums">{formatPaise(totals.subtotal)}</dd></div>{totals.discount > 0 && <div className="enter"><dt>Discount, {coupon!.code}</dt><dd className="tabular-nums">−{formatPaise(totals.discount)}</dd></div>}<div><dt>{method.is_pickup ? "Pickup" : "Delivery"}</dt><dd className="tabular-nums">{totals.shipping ? formatPaise(totals.shipping) : "Free"}</dd></div>{totals.tax > 0 && !tax.inclusive && <div><dt>Tax</dt><dd className="tabular-nums">{formatPaise(totals.tax)}</dd></div>}<div className="mt-2 border-t border-line pt-4 text-lg font-medium"><dt>Total</dt><dd className="tabular-nums" data-testid="total">{formatPaise(totals.total)}</dd></div></dl>
        {totals.tax > 0 && tax.inclusive && <p className="hint">Includes {formatPaise(totals.tax)} tax.</p>}
        <div aria-live="assertive">{message && <p data-message tabIndex={-1} className="error mt-4 border-l-2 border-red pl-4">{message}</p>}</div>
        <button className="btn mt-6 w-full" disabled={busy || blocked} data-busy={busy || undefined}>{busy ? "One moment…" : payment === "online" ? `Pay ${formatPaise(totals.total)}` : "Place order"}</button>
        {terms && <p className="hint mt-4">By ordering you accept the <Link className="link" href="/policies/terms">terms and conditions</Link>.</p>}</aside>
    </form>
  );
}

/** Not a form of its own: it sits inside the checkout form, so Enter must not place the order. */
function CodeBox({ applied, onChange }: { applied: string; onChange: (coupon: { code: string; discount: number } | null) => void }) {
  const [text, setText] = useState(""), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  async function apply() {
    if (busy || !text.trim()) return;
    setBusy(true); setError("");
    const result = await checkCode(text).catch(() => ({ error: "That did not reach the store. Try again." }));
    if ("error" in result) setError(result.error); else { onChange(result); setText(""); }
    setBusy(false);
  }
  if (applied) return <p className="enter mt-6 flex items-center justify-between gap-4 border border-champagne bg-white px-4 py-2 text-sm"><span><strong>{applied}</strong> applied</span><button type="button" className="link py-2" onClick={() => onChange(null)}>Remove<span className="sr-only"> code {applied}</span></button></p>;
  return <details className="mt-6 border-t border-line pt-3"><summary className="link inline-block list-none py-2 text-sm">Have a discount code?</summary><div className="mt-2 flex"><input aria-label="Discount code" className="input uppercase" value={text} maxLength={24} autoComplete="off" autoCapitalize="characters" aria-invalid={!!error || undefined} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void apply(); } }} /><button type="button" className="btn btn-line" disabled={busy} data-busy={busy || undefined} onClick={apply}>{busy ? "Checking…" : "Apply"}</button></div><p role="alert" className="error mt-2 empty:hidden">{error}</p></details>;
}

export function PayNow({ token, total }: { token: string; total: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function go() {
    setBusy(true); setMessage("");
    try {
      const start = await retryPayment(token);
      if ("error" in start) setMessage(start.error);
      else if ((await pay(start.payment)) === "dismissed") setMessage("The payment window was closed before paying.");
    } catch { setMessage("The payment window could not be opened. Check your connection and try again."); }
    setBusy(false); router.refresh();
  }
  async function drop() { setBusy(true); const { error } = await cancelUnpaidOrder(token).catch(() => ({ error: "That did not work. Try again." })); if (error) setMessage(error); setBusy(false); router.refresh(); }
  return <div className="grid justify-items-start gap-3"><div className="flex flex-wrap gap-3"><button type="button" className="btn" disabled={busy} data-busy={busy || undefined} onClick={go}>{busy ? "One moment…" : `Pay ${total}`}</button><button type="button" className="btn btn-line" disabled={busy} data-busy={busy || undefined} onClick={drop}>Cancel order</button></div><p role="status" className="error">{message}</p></div>;
}
