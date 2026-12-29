import Link from "next/link";
import { signOut } from "@/actions/account";
import { Stage } from "@/components/stage";
import { allows, requireStaff } from "@/lib/auth";
export const metadata = { title: "My deliveries", robots: { index: false, follow: false } };
/** Made for one hand on a phone. A delivery person sees this and nothing else of the admin panel. */
export default async function DeliveryLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireStaff("delivery");
  return (
    <div className="ui min-h-dvh"><Stage /><a className="skip-link" href="#main">Skip to content</a>
      <header className="bg-wine-deep text-white"><div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-3"><p><span className="font-display text-2xl tracking-[0.06em]">SARTÉ</span><span className="block text-xs opacity-75">{viewer.name || viewer.email}</span></p><div className="flex items-center gap-5 text-sm">{allows(viewer.role, "support") && <Link href="/admin/delivery" className="link py-3">Admin panel</Link>}<form action={signOut}><button className="link py-3">Sign out</button></form></div></div></header>
      <main id="main" className="mx-auto max-w-2xl p-5 pb-24">{children}</main></div>
  );
}
