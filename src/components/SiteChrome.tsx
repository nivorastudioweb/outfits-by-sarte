"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Grid2X2, Images, Home, Sparkles, MapPin, ArrowUpRight } from "lucide-react";

const desktopLinks = [
  { href: "/collections", label: "Collections" },
  { href: "/lookbook", label: "Lookbook" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const mobileLinks = [
  { href: "/collections", label: "Edit", Icon: Grid2X2 },
  { href: "/lookbook", label: "Lookbook", Icon: Images },
  { href: "/", label: "Home", Icon: Home },
  { href: "/about", label: "About", Icon: Sparkles },
  { href: "/contact", label: "Visit", Icon: MapPin },
];

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const isHome = path === "/";

  return (
    <header className={`site-header${isHome ? " is-home" : ""}${scrolled ? " is-scrolled" : ""}`}>
      <div className="header-inner">
        <nav className="desktop-nav nav-left" aria-label="Main navigation">
          {desktopLinks.slice(0, 2).map((item) => (
            <NavLink key={item.href} {...item} path={path} />
          ))}
        </nav>
        <Link href="/" className="wordmark" aria-label="Outfits by Sarté home">
          <span className="wordmark-overline">OUTFITS BY</span>
          <span className="wordmark-name">SARTÉ</span>
        </Link>
        <nav className="desktop-nav nav-right" aria-label="More navigation">
          {desktopLinks.slice(2).map((item) => (
            <NavLink key={item.href} {...item} path={path} />
          ))}
          <Link className="header-enquire" href="/contact">
            Enquire <ArrowUpRight size={14} strokeWidth={1.6} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </header>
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

export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="mobile-nav" aria-label="Mobile navigation">
      {mobileLinks.map(({ href, label, Icon }) => {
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

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand-block">
          <Link href="/" className="footer-wordmark" aria-label="Outfits by Sarté home">SARTÉ</Link>
          <p>A considered way to discover fashion.<br />Visit us in Rajbagh, Srinagar.</p>
        </div>
        <div className="footer-column">
          <span className="footer-heading">Explore</span>
          <Link href="/collections">Collections</Link>
          <Link href="/lookbook">Lookbook</Link>
          <Link href="/about">About SARTÉ</Link>
          <Link href="/reviews">Customer review</Link>
        </div>
        <div className="footer-column footer-address">
          <span className="footer-heading">Visit the boutique</span>
          <p>Post Office Lane, near Cafe Morals,<br />Ikhrajpora, Rajbagh, Srinagar,<br />Jammu and Kashmir 190008</p>
          <a href={`tel:${"+919469367861"}`}>+91 94693 67861</a>
          <Link className="footer-directions" href="/contact">Plan your visit <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} Outfits by Sarté</span>
        <span>Made for the moments that matter.</span>
      </div>
    </footer>
  );
}
