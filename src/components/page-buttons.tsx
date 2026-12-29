"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { ArrowRight, BadgePercent, FileText, Gem, Grid2X2, Heart, HelpCircle, Home, Images, LayoutDashboard, LogIn, type LucideIcon, MapPin, MapPinned, MessageCircle, Package, Quote, Ruler, ShoppingBag, Sparkles, Star, Store, Truck, User, UserPlus } from "lucide-react";
import { CloseButton, Dialog } from "./dialog";
import type { NavItem } from "./SiteChrome";
import { useStore } from "./store";

type Page = { href: string; label: string; Icon: LucideIcon; count?: number };

/** Every page a visitor can open, in the groups they would look for them. */
function useGroups(policies: NavItem[]): { title: string; pages: Page[] }[] {
  const { bag, ready, signedIn, desk } = useStore();
  // Customers who are signed in see no staff buttons. The pages themselves check the role on the server.
  const staff: { title: string; pages: Page[] }[] = !ready || (signedIn && !desk) ? [] : [{ title: "For staff", pages:
    desk === "/admin" ? [{ href: "/admin", label: "Admin panel", Icon: LayoutDashboard }, { href: "/admin/delivery", label: "Delivery panel", Icon: Truck }]
    : desk ? [{ href: desk, label: "My deliveries", Icon: Truck }]
    : [{ href: "/login?next=/admin", label: "Staff sign in", Icon: LayoutDashboard }] }];
  return [
    { title: "Shop", pages: [
      { href: "/shop", label: "All pieces", Icon: Store }, { href: "/new", label: "New in", Icon: Sparkles },
      { href: "/bestsellers", label: "Bestsellers", Icon: Star }, { href: "/sale", label: "Sale", Icon: BadgePercent },
      { href: "/collections", label: "Collections", Icon: Grid2X2 }, { href: "/lookbook", label: "Lookbook", Icon: Images },
    ] },
    { title: "Your bag and account", pages: [
      { href: "/bag", label: "Bag", Icon: ShoppingBag, count: bag.count },
      ...(bag.count > 0 ? [{ href: "/checkout", label: "Checkout", Icon: Package }] : []),
      ...(signedIn
        ? [{ href: "/account", label: "My account", Icon: User }, { href: "/account/orders", label: "My orders", Icon: Package }, { href: "/account/addresses", label: "My addresses", Icon: MapPinned }]
        : [{ href: "/login", label: "Sign in", Icon: LogIn }, { href: "/register", label: "Register", Icon: UserPlus }]),
      { href: "/account/wishlist", label: "Wishlist", Icon: Heart }, { href: "/track", label: "Track an order", Icon: Truck },
    ] },
    ...staff,
    { title: "The boutique", pages: [
      { href: "/", label: "Home", Icon: Home }, { href: "/about", label: "About", Icon: Gem },
      { href: "/contact", label: "Visit and contact", Icon: MapPin }, { href: "/reviews", label: "Reviews", Icon: Quote },
      { href: "/faq", label: "Questions", Icon: HelpCircle }, { href: "/help", label: "Get help", Icon: MessageCircle },
      { href: "/size-guide", label: "Size guide", Icon: Ruler }, ...policies.map((p) => ({ href: p.url, label: p.label, Icon: FileText })),
    ] },
  ];
}

function PageButton({ page: { href, label, Icon, count }, n, onClick }: { page: Page; n: number; onClick?: () => void }) {
  const here = usePathname() === href;
  return (
    <li style={{ "--n": n } as CSSProperties}>
      <Link href={href} className="page-btn" aria-current={here ? "page" : undefined} onClick={onClick}>
        <Icon className="page-btn-icon" size={18} strokeWidth={1.5} aria-hidden="true" />
        <span>{label}</span>
        {!!count && <span className="page-btn-count">{count}<span className="sr-only"> {count === 1 ? "piece" : "pieces"}</span></span>}
        <ArrowRight className="page-btn-arrow" size={16} strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </li>
  );
}

/** The full menu. */
export function MenuSheet({ open, onClose, policies }: { open: boolean; onClose: () => void; policies: NavItem[] }) {
  const groups = useGroups(policies);
  const before = groups.map((_, i) => groups.slice(0, i).reduce((sum, g) => sum + g.pages.length, 0));
  return (
    <Dialog open={open} onClose={onClose} label="Menu" className="drawer menu-sheet">
      <div className="menu-head"><p className="font-display text-2xl">Menu</p><CloseButton onClick={onClose} label="Close menu" /></div>
      <nav aria-label="All pages" className="menu-body">
        {groups.map((g, i) => (
          <section key={g.title}>
            <h2>{g.title}</h2>
            <ul className="page-btns">{g.pages.map((p, k) => <PageButton key={p.href} page={p} n={before[i] + k} onClick={onClose} />)}</ul>
          </section>
        ))}
      </nav>
    </Dialog>
  );
}

const STRIP = ["/shop", "/new", "/collections", "/lookbook", "/bag", "/login", "/register", "/account", "/account/orders", "/account/wishlist", "/track", "/contact", "/admin", "/admin/delivery", "/delivery"];

/** The main pages as buttons, above the footer. Left out while someone is paying. */
export function PageStrip() {
  const path = usePathname();
  const pages = useGroups([]).flatMap((g) => g.pages).filter((p) => STRIP.includes(p.href));
  if (path === "/checkout" || path.startsWith("/order/")) return null;
  return (
    <nav className="ui page-strip" aria-label="Go to another page">
      <h2 className="font-display">Where to next?</h2>
      <ul className="page-btns">{pages.map((p, n) => <PageButton key={p.href} page={p} n={n} />)}</ul>
    </nav>
  );
}
