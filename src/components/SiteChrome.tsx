"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Grid2X2, Images, Home, Sparkles, MapPin, ArrowUpRight, Search, ShoppingBag, User } from "lucide-react";
import { SearchOverlay } from "./search";
import { Lines } from "./Lines";
import { useStore } from "./store";

export type NavItem = { label: string; url: string };

const mobileLinks = [
  { href: "/collections", label: "Edit", Icon: Grid2X2 },
  { href: "/lookbook", label: "Lookbook", Icon: Images },
  { href: "/", label: "Home", Icon: Home },
  { href: "/about", label: "About", Icon: Sparkles },
  { href: "/contact", label: "Visit", Icon: MapPin },
];

/** `open` is true once a product is published. The shop, account and bag links appear then, and not before. */
export function SiteHeader({ nav, open }: { nav: NavItem[]; open: boolean }) {
  const path = usePathname();
  const { bag, setBagOpen, signedIn } = useStore();
  const [search, setSearch] = useState(false);
  const left = [...(open ? [{ label: "Shop", url: "/shop" }] : []), ...nav.slice(0, 2)];
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setSearch(false), [path]);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const isHome = path === "/";

  return (
    <>
    <header className={`site-header${isHome ? " is-home" : ""}${scrolled ? " is-scrolled" : ""}${open ? " has-shop" : ""}`}>
      <div className="header-inner">
        <nav className="desktop-nav nav-left" aria-label="Main navigation">
          {left.map((item) => (
            <NavLink key={item.url} href={item.url} label={item.label} path={path} />
          ))}
        </nav>
        <Link href="/" className="wordmark" aria-label="Outfits by Sarté home">
          <span className="wordmark-overline">OUTFITS BY</span>
          <span className="wordmark-name">SARTÉ</span>
        </Link>
        <nav className="desktop-nav nav-right" aria-label="More navigation">
          {nav.slice(2).map((item) => (
            <NavLink key={item.url} href={item.url} label={item.label} path={path} />
          ))}
          <Link className="header-enquire" href="/contact">
            Enquire <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </nav>
        {open && (
          <div className="shop-tools">
            <button type="button" className="shop-tool shop-tool-search" onClick={() => setSearch(true)} aria-label="Search the shop"><Search size={18} strokeWidth={1.5} aria-hidden="true" /></button>
            <Link className="shop-tool shop-tool-account" href={signedIn ? "/account" : "/login"} aria-label={signedIn ? "Your account" : "Sign in"}><User size={18} strokeWidth={1.5} aria-hidden="true" /></Link>
            <button type="button" className="shop-tool" onClick={() => setBagOpen(true)} aria-label={`Open bag, ${bag.count} ${bag.count === 1 ? "piece" : "pieces"}`}><ShoppingBag size={18} strokeWidth={1.5} aria-hidden="true" />{bag.count > 0 && <span key={bag.count} className="shop-tool-count">{bag.count}</span>}</button>
          </div>
        )}
      </div>
    </header>
    {open && <SearchOverlay open={search} onClose={() => setSearch(false)} />}
    </>
  );
}

function NavLink({ href, label, path }: { href: string; label: string; path: string }) {
  const active = path === href || (href !== "/" && path.startsWith(`${href}/`));
  return (
    <Link className={`nav-link${active ? " active" : ""}`} href={href} aria-current={active ? "page" : undefined}>
      {label}
    </Link>
  );
}

export function MobileNav({ open }: { open: boolean }) {
  const path = usePathname();
  const links = open ? mobileLinks.map((link) => (link.href === "/about" ? { href: "/shop", label: "Shop", Icon: ShoppingBag } : link)) : mobileLinks;
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {links.map(({ href, label, Icon }) => {
        const active = path === href || (href !== "/" && path.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            className={`mobile-nav-item${active ? " active" : ""}${label === "Home" ? " mobile-home" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <span className="mobile-nav-icon"><Icon size={label === "Home" ? 20 : 17} strokeWidth={label === "Home" ? 1.7 : 1.55} aria-hidden="true" /></span>
            <span className="mobile-nav-label">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export type FooterStore = { address: string; phone: string; email: string; hours: string; gstin: string };

export function SiteFooter({ nav, store, open, policies, socials }: { nav: NavItem[]; store: FooterStore; open: boolean; policies: NavItem[]; socials: NavItem[] }) {
  const { desk } = useStore();
  const shop = [{ label: "Shop all pieces", url: "/shop" }, { label: "Track an order", url: "/track" }, { label: "Questions", url: "/faq" }, { label: "Get help", url: "/help" }];
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Link href="/" className="footer-wordmark" aria-label="Outfits by Sarté home">{[..."SARTÉ"].map((l) => <span key={l} className="word-letter">{l}</span>)}</Link>
          <p>A considered way to discover fashion.<br />Visit us in Rajbagh, Srinagar.</p>
        </div>
        <div className="footer-column">
          <span className="footer-heading">Explore</span>
          {[...nav, ...(open ? shop : []), ...socials].map((item) => <Link key={item.url} href={item.url}>{item.label}</Link>)}
          {desk && <Link href={desk}>{desk === "/admin" ? "Admin panel" : "My deliveries"}</Link>}
        </div>
        <div className="footer-column footer-address">
          <span className="footer-heading">Visit the boutique</span>
          <p><Lines text={store.address} /></p>
          <a href={`tel:${store.phone.replace(/\s/g, "")}`}>{store.phone}</a>
          {store.email && <a href={`mailto:${store.email}`}>{store.email}</a>}
          {store.hours && <p><Lines text={store.hours} /></p>}
          <Link className="footer-directions" href="/contact">Plan your visit <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Outfits by Sarté{store.gstin && `, GSTIN ${store.gstin}`}</span>
        {policies.map((p) => <Link key={p.url} href={p.url}>{p.label}</Link>)}
        <span>Made for the moments that matter.</span>
      </div>
    </footer>
  );
}
