import Link from "next/link";
import { signOut } from "@/actions/account";
import { AdminNav, FindAnything } from "@/components/admin/nav";
import { Stage } from "@/components/stage";
import { allows, requireStaff } from "@/lib/auth";
import { asUser } from "@/lib/db";

export const metadata = { title: { default: "Admin", template: "%s | SARTÉ admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireStaff();
  const [n] = await asUser(viewer.id, (tx) => tx`select
    (select count(*)::int from public.orders where status in ('confirmed', 'processing') or needs_attention <> '') as orders,
    (select count(*)::int from public.reviews where status = 'pending') as reviews,
    (select count(*)::int from public.support_requests where status = 'open') as inbox,
    (select count(*)::int from public.orders where status = 'processing' and packed_at is not null) as ready`);
  const manager = allows(viewer.role, "manager");
  const groups = [
    { label: "Every day", links: [{ url: "/admin", label: "Dashboard" }, { url: "/admin/orders", label: "Orders", count: n.orders }, { url: "/admin/delivery", label: "Delivery", count: n.ready }, { url: "/admin/inbox", label: "Messages", count: n.inbox }, { url: "/admin/reviews", label: "Reviews", count: n.reviews }] },
    { label: "Shop", links: [{ url: "/admin/products", label: "Products" }, { url: "/admin/inventory", label: "Stock" }, ...(manager ? [{ url: "/admin/content/discounts", label: "Discount codes" }] : []), { url: "/admin/customers", label: "Customers" }] },
    ...(manager ? [{ label: "Website", links: [{ url: "/admin/photos", label: "Website photos" }, { url: "/admin/content", label: "Content" }, { url: "/admin/pages", label: "Policies" }, { url: "/admin/newsletter", label: "Newsletter" }] },
      { label: "Business", links: [{ url: "/admin/reports", label: "Reports" }, { url: "/admin/settings", label: "Settings" }, ...(viewer.role === "owner" ? [{ url: "/admin/staff", label: "Staff" }] : []), { url: "/admin/activity", label: "Activity" }] }] : []),
    { label: "", links: [{ url: "/admin/help", label: "How to" }] },
  ];
  return (
    <div className="ui admin min-h-dvh lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)]">
      <Stage />
      <a className="skip-link" href="#main">Skip to content</a>
      <aside className="print:hidden bg-paper p-5 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:bg-wine-deep lg:px-6 lg:py-5 lg:text-white">
        <div className="mb-4 flex items-baseline justify-between lg:mb-5 lg:block"><Link href="/admin" className="font-display text-2xl tracking-[0.06em]">SARTÉ</Link><p className="text-xs opacity-75">Admin panel</p></div>
        <FindAnything />
        <AdminNav groups={groups} />
        <div className="mt-6 flex flex-wrap items-center gap-x-5 border-t border-line pt-4 text-sm lg:mt-auto lg:pt-3 lg:grid lg:border-white/20"><p className="max-w-full truncate text-xs opacity-75" title={viewer.email}>{viewer.email}, {viewer.role}</p><Link href="/" className="link py-2">View the site</Link><form action={signOut}><button className="link py-2">Sign out</button></form></div>
      </aside>
      <main id="main" className="min-w-0 p-5 pb-24 md:p-10 print:p-0">{children}</main>
    </div>
  );
}
