"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Heart, Menu, Search, ShoppingBag, User } from "lucide-react";
import type { Card } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";
import { CloseButton, Dialog } from "./dialog";
import { useStore } from "./store";

type NavItem = { label: string; url: string };

export function Header({ nav, categories, announcement }: { nav: NavItem[]; categories: NavItem[]; announcement: { text: string; link: string } | null }) {
  const path = usePathname();
  const { bag, setBagOpen, signedIn, staff } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMenu(false); setSearch(false); }, [path]);
  const current = (url: string) => (path === url || path.startsWith(`${url}/`) ? "page" as const : undefined);

  return (
    <>
      {announcement && (
        <p className="on-dark bg-velvet px-4 py-2 text-center text-sm text-white">
          {announcement.link ? <Link href={announcement.link} className="link">{announcement.text}</Link> : announcement.text}
        </p>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="wrap grid h-18 grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex items-center">
            <button type="button" className="icon-btn -ml-3 lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={22} strokeWidth={1.5} /></button>
            <nav aria-label="Main" className="hidden gap-7 lg:flex">
              {nav.map((n) => <Link key={n.url} href={n.url} aria-current={current(n.url)} className="border-b border-transparent py-2 text-sm hover:border-ink aria-[current]:border-zari">{n.label}</Link>)}
            </nav>
          </div>
          <Link href="/" className="font-display text-[1.75rem] leading-none tracking-[0.04em]" aria-label="Outfits by SARTÉ, home">SARTÉ</Link>
          <div className="-mr-3 flex justify-end">
            <button type="button" className="icon-btn" onClick={() => setSearch(true)} aria-label="Search"><Search size={20} strokeWidth={1.5} /></button>
            <Link href={signedIn ? "/account" : "/login"} className="icon-btn max-sm:hidden" aria-label={signedIn ? "Your account" : "Sign in"}><User size={20} strokeWidth={1.5} /></Link>
            <Link href="/account/wishlist" className="icon-btn max-sm:hidden" aria-label="Wishlist"><Heart size={20} strokeWidth={1.5} /></Link>
            <button type="button" className="icon-btn relative" onClick={() => setBagOpen(true)} aria-label={`Open bag, ${bag.count} ${bag.count === 1 ? "piece" : "pieces"}`}>
              <ShoppingBag size={20} strokeWidth={1.5} />
              {bag.count > 0 && <span className="absolute top-1 right-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-velvet px-1 text-[0.6875rem] leading-none font-medium text-white">{bag.count}</span>}
            </button>
          </div>
        </div>
      </header>

      <Dialog open={menu} onClose={() => setMenu(false)} label="Menu" className="drawer drawer-left">
        <div className="flex h-18 items-center justify-between border-b border-line px-5"><span className="font-display text-xl">Menu</span><CloseButton onClick={() => setMenu(false)} label="Close menu" /></div>
        <nav aria-label="Mobile" className="flex-1 overflow-y-auto px-5 py-6">
          <ul>{nav.map((n) => <li key={n.url}><Link href={n.url} aria-current={current(n.url)} className="block py-2.5 font-display text-2xl aria-[current]:text-velvet">{n.label}</Link></li>)}</ul>
          {categories.length > 0 && <ul className="mt-6 border-t border-line pt-5">{categories.map((c) => <li key={c.url}><Link href={c.url} className="block py-2">{c.label}</Link></li>)}</ul>}
          <ul className="mt-6 border-t border-line pt-5">
            <li><Link href={signedIn ? "/account" : "/login"} className="block py-2">{signedIn ? "Your account" : "Sign in or register"}</Link></li>
            <li><Link href="/account/wishlist" className="block py-2">Wishlist</Link></li>
            <li><Link href="/track" className="block py-2">Track an order</Link></li>
            <li><Link href="/contact" className="block py-2">Contact the boutique</Link></li>
            {staff && <li><Link href="/admin" className="block py-2">Admin panel</Link></li>}
          </ul>
        </nav>
      </Dialog>
      <SearchOverlay open={search} onClose={() => setSearch(false)} />
    </>
  );
}

function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ q: string; items: Card[]; total: number; collections: { slug: string; name: string }[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const term = q.trim();

  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => {
    if (term.length < 2) return;
    const stop = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: stop.signal });
        if (response.ok) setFound({ q: term, ...(await response.json()) });
      } catch { /* a newer search replaced this one */ }
    }, 220);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [term]);
  const results = term.length >= 2 ? found : null;

  return (
    <Dialog open={open} onClose={onClose} label="Search" className="sheet sheet-top">
      <div className="wrap py-5">
        <form role="search" className="flex items-center gap-3 border-b border-ink" onSubmit={(e) => { e.preventDefault(); if (term) { router.push(`/shop?q=${encodeURIComponent(term)}`); onClose(); } }}>
          <Search size={22} strokeWidth={1.5} aria-hidden />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} type="search" aria-label="Search the shop" placeholder="Search by piece, colour or fabric" className="h-16 min-w-0 flex-1 bg-transparent font-display text-xl outline-none placeholder:text-muted" />
          <CloseButton onClick={onClose} label="Close search" />
        </form>
        <div className="min-h-24 py-6" aria-live="polite" aria-busy={term.length >= 2 && results?.q !== term}>
          {term.length < 2 ? <p className="text-muted">Type at least two letters.</p>
            : !results ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton aspect-[4/5]" />)}</div>
            : results.items.length === 0 && results.collections.length === 0 ? <p>Nothing matches “{results.q}”. Try a colour or a fabric, or <Link className="link" href="/contact">ask the boutique</Link>.</p>
            : <>
                {results.collections.length > 0 && <p className="mb-5 flex flex-wrap gap-x-6 gap-y-2">{results.collections.map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="link">{c.name}</Link>)}</p>}
                <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {results.items.map((p) => (
                    <li key={p.id}><Link href={`/products/${p.slug}`} className="block">
                      <span className="relative block aspect-[4/5] bg-plaster">{p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="(max-width: 640px) 45vw, 15vw" className="object-cover" />}</span>
                      <span className="mt-2 block text-sm">{p.name}</span><span className="block text-sm text-muted">{formatPaise(p.sale ?? p.price)}</span>
                    </Link></li>
                  ))}
                </ul>
                {results.total > results.items.length && <p className="mt-6"><Link className="link" href={`/shop?q=${encodeURIComponent(results.q)}`}>See all {results.total} results</Link></p>}
              </>}
        </div>
      </div>
    </Dialog>
  );
}
