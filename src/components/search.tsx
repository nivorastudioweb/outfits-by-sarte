"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { Card } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";
import { CloseButton, Dialog } from "./dialog";

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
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
                      <span className="relative block aspect-[4/5] bg-paper">{p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="(max-width: 640px) 45vw, 15vw" className="object-cover" />}</span>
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
