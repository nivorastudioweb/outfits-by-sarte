import Link from "next/link";
import { Checkout } from "@/components/checkout";
import { getViewer } from "@/lib/auth";
import { findBagId, readBag } from "@/lib/bag";
import { getContent, whatsappUrl } from "@/lib/content";
import { asUser } from "@/lib/db";
import { env } from "@/lib/env";
import { pageMeta } from "@/lib/seo";
import type { Address } from "@/lib/orders";

export const generateMetadata = () => pageMeta({ title: "Checkout", description: "Complete your order.", path: "/checkout", index: false });
export default async function CheckoutPage() {
  const [viewer, content, bag] = await Promise.all([getViewer(), getContent(), findBagId().then(readBag)]);
  const { settings, shipping } = content;
  if (bag.lines.length === 0) return <div className="wrap pt-14"><h1 className="text-3xl">Checkout</h1><p className="mt-6">Your bag is empty.</p><Link href="/shop" className="btn mt-6">Browse the shop</Link></div>;
  const online = !!env.razorpay, cod = settings.checkout.cod_enabled;
  if (shipping.length === 0 || (!online && !cod)) return (
    <div className="wrap pt-14"><h1 className="max-w-2xl text-3xl">Order with the boutique directly</h1><p className="mt-6 max-w-lg text-lg">Online checkout is not open yet. Send us your bag on WhatsApp and we will arrange payment and delivery with you.</p>
      <a className="btn mt-8" target="_blank" rel="noreferrer" href={whatsappUrl(settings.store.whatsapp, `Hello, I would like to order:\n${bag.lines.map((l) => `${l.quantity} × ${l.name}${[l.color, l.size].filter(Boolean).length ? ` (${[l.color, l.size].filter(Boolean).join(", ")})` : ""}`).join("\n")}`)}>Send my bag on WhatsApp</a></div>);
  const addresses = viewer ? await asUser(viewer.id, (tx) => tx`select id, full_name, phone, line1, line2, city, state, pincode, is_default from public.addresses where user_id = ${viewer.id} order by is_default desc, created_at`) : [];
  return <Checkout bag={bag} methods={shipping} tax={settings.tax} online={online} cod={cod} viewer={viewer && { name: viewer.name, email: viewer.email, phone: viewer.phone }} addresses={addresses.map((a) => ({ ...a })) as unknown as (Address & { id: string })[]} terms={content.pages.some((p) => p.slug === "terms")} />;
}
