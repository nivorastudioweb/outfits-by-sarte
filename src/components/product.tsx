"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import type { Card, Product } from "@/lib/catalog";
import { formatPaise } from "@/lib/money";
import { Stepper } from "./bag";
import { CloseButton, Dialog } from "./dialog";
import { flyToBag } from "./stage";
import { useStore } from "./store";

export function Price({ price, sale, className = "" }: { price: number; sale: number | null; className?: string }) {
  if (sale === null) return <span className={`price tabular-nums ${className}`}>{formatPaise(price)}</span>;
  return <span className={`price tabular-nums ${className}`}><span className="sr-only">Sale price </span><span className="text-red">{formatPaise(sale)}</span> <span className="sr-only">Original price </span><s className="text-muted">{formatPaise(price)}</s></span>;
}

export function SaveButton({ id, name, className = "" }: { id: string; name: string; className?: string }) {
  const { saved, save } = useStore();
  const on = saved.has(id);
  return <button type="button" className={`icon-btn ${className}`} aria-pressed={on} aria-label={on ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`} onClick={() => save(id, name)}><Heart size={20} strokeWidth={1.5} className={on ? "fill-red text-red" : ""} /></button>;
}

export function ProductCard({ product: p, priority = false }: { product: Card; priority?: boolean }) {
  const [quick, setQuick] = useState(false);
  const sizes = "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw";
  return (
    <article className="group relative">
      <div className="product-photo relative aspect-[4/5] overflow-hidden bg-paper">
        {p.images[0] && <Image src={p.images[0].url} alt={p.images[0].alt || p.name} fill sizes={sizes} priority={priority} className="object-cover" />}
        {p.images[1] && <Image src={p.images[1].url} alt="" fill sizes={sizes} className="object-cover opacity-0 group-hover:opacity-100 max-md:hidden" />}
        {(!p.in_stock || p.sale !== null) && <span className={`absolute top-0 left-0 px-3 py-1 text-xs text-white ${p.in_stock ? "bg-red" : "bg-ink"}`}>{p.in_stock ? "Sale" : "Sold out"}</span>}
        {p.in_stock && <button type="button" onClick={() => setQuick(true)} className="quick-view absolute inset-x-3 bottom-3 z-10 hidden min-h-11 bg-white text-sm opacity-0 group-hover:opacity-100 focus-visible:opacity-100 md:block" aria-label={`Quick view of ${p.name}`}>Quick view</button>}
      </div>
      <SaveButton id={p.id} name={p.name} className="absolute top-0 right-0 z-10 bg-white/85" />
      <div className="pt-3">
        <h3 className="text-[1.375rem] leading-tight"><Link href={`/products/${p.slug}`} className="after:absolute after:inset-0">{p.name}</Link></h3>
        <p className="mt-0.5 text-sm"><Price price={p.price} sale={p.sale} /></p>
        {p.colors.length > 1 && <p className="mt-1 text-xs text-muted">{p.colors.length} colours</p>}
      </div>
      {quick && <QuickView slug={p.slug} name={p.name} onClose={() => setQuick(false)} />}
    </article>
  );
}

export function ProductGrid({ products, priority = 0 }: { products: Card[]; priority?: number }) {
  return <ul className="arrive grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">{products.map((p, i) => <li key={p.id}><ProductCard product={p} priority={i < priority} /></li>)}</ul>;
}

function QuickView({ slug, name, onClose }: { slug: string; name: string; onClose: () => void }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);
  const load = (node: HTMLDivElement | null) => {
    if (!node || started.current) return;
    started.current = true;
    fetch(`/api/products/${slug}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setProduct).catch(() => setFailed(true));
  };
  return (
    <Dialog open onClose={onClose} label={name} className="sheet">
      <div ref={load} className="relative grid md:grid-cols-2">
        <div className="absolute top-2 right-2 z-10 bg-white"><CloseButton onClick={onClose} /></div>
        {failed ? <p className="p-10 md:col-span-2">This piece could not be loaded. <Link className="link" href={`/products/${slug}`}>Open its page</Link></p> : !product ? (
          <><div className="skeleton aspect-[4/5]" /><div className="grid content-start gap-4 p-8 pt-16"><div className="skeleton h-9 w-3/4" /><div className="skeleton h-5 w-1/3" /><div className="skeleton h-28" /></div></>
        ) : (
          <>
            <div className="relative aspect-[4/5] bg-paper max-md:aspect-square">{product.images[0] && <Image src={product.images[0].url} alt={product.images[0].alt} fill sizes="(max-width: 768px) 100vw, 31rem" className="object-cover object-top" />}</div>
            <div className="grid content-start gap-5 p-6 md:p-10 md:pt-14">
              <div><h2 className="text-2xl">{product.name}</h2><p className="mt-2 text-lg"><Price price={product.price} sale={product.sale} /></p></div>
              {product.summary && <p>{product.summary}</p>}
              <PurchasePanel product={product} compact onAdded={onClose} />
              <Link href={`/products/${product.slug}`} className="link justify-self-start">See full details</Link>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

export function PurchasePanel({ product, compact = false, onAdded, onColor }: { product: Product; compact?: boolean; onAdded?: () => void; onColor?: (color: string) => void }) {
  const { add, busy } = useStore();
  const router = useRouter();
  const { variants } = product;
  const colors = useMemo(() => [...new Map(variants.filter((v) => v.color).map((v) => [v.color, v.color_hex])).entries()], [variants]);
  const [color, setColor] = useState(() => (variants.find((v) => v.stock > 0) ?? variants[0])?.color ?? "");
  const inColor = variants.filter((v) => v.color === color);
  const hasSizes = inColor.some((v) => v.size);
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [ask, setAsk] = useState(false);
  const [away, setAway] = useState(false);
  const panel = useRef<HTMLDivElement>(null), buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (compact || !buttons.current) return;
    const seen = new IntersectionObserver(([e]) => setAway(!e.isIntersecting));
    seen.observe(buttons.current);
    return () => seen.disconnect();
  }, [compact]);
  const chosen = hasSizes ? inColor.find((v) => v.size === size) : inColor[0];
  const soldOut = !variants.some((v) => v.stock > 0);
  const base = product.sale ?? product.price;

  async function submit(buyNow: boolean) {
    if (!chosen) { setAsk(true); panel.current?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    const inside = await add(chosen.id, Math.min(quantity, chosen.stock), !buyNow);
    if (inside) flyToBag(panel.current);
    if (inside && buyNow) router.push("/checkout");
    if (inside) onAdded?.();
  }

  return (
    <div ref={panel} className="grid gap-6">
      {colors.length > 0 && (
        <fieldset><legend className="mb-2 text-sm">Colour: <span className="font-medium">{color}</span></legend>
          <div className="flex flex-wrap gap-2">{colors.map(([name, hex]) => (
            <label key={name} className="choice relative grid h-11 min-w-11 place-items-center border border-line px-1.5 has-checked:border-ink has-checked:outline-1 has-checked:outline-ink has-focus-visible:outline-2" title={name}>
              <input type="radio" name={`color-${product.id}`} className="sr-only" checked={color === name} onChange={() => { setColor(name); setQuantity(1); onColor?.(name); }} />
              {hex ? <span className="h-7 w-7 border border-ink/15" style={{ backgroundColor: hex }}><span className="sr-only">{name}</span></span> : <span className="px-2 text-sm">{name}</span>}
            </label>))}</div>
        </fieldset>
      )}
      {hasSizes && (
        <fieldset aria-describedby={ask && !chosen ? "size-help" : undefined}>
          <legend className="mb-2 flex w-full justify-between text-sm"><span>Size{size && <>: <span className="font-medium">{size}</span></>}</span><Link href="/size-guide" className="link">Size guide</Link></legend>
          <div className="flex flex-wrap gap-2">{inColor.map((v) => (
            <label key={v.id} className={`choice relative grid h-12 min-w-14 place-items-center border px-3 has-checked:border-wine has-checked:bg-wine has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-wine ${v.stock ? "border-line hover:border-ink" : "cursor-not-allowed border-line text-muted line-through"}`}>
              <input type="radio" name={`size-${product.id}`} className="sr-only" disabled={!v.stock} checked={size === v.size} onChange={() => { setSize(v.size); setQuantity(1); setAsk(false); }} />
              {v.size}{!v.stock && <span className="sr-only"> sold out</span>}
            </label>))}</div>
          {ask && !chosen && <p id="size-help" className="error mt-2" role="alert">Choose a size first.</p>}
        </fieldset>
      )}
      {!soldOut && !compact && (
        <div className="flex items-center gap-4"><Stepper value={quantity} max={Math.min(10, chosen?.stock ?? 10)} onChange={setQuantity} label="Quantity" />
          {chosen && <p className="text-sm">{chosen.stock === 0 ? "Sold out" : chosen.stock <= 3 ? `Only ${chosen.stock} left` : "In stock"}</p>}</div>
      )}
      {chosen && chosen.price !== base && <p>This option is <strong className="font-medium">{formatPaise(chosen.price)}</strong>.</p>}
      <div ref={buttons} className="grid gap-3">
        <button type="button" className="btn" data-busy={busy || undefined} disabled={busy || soldOut || chosen?.stock === 0} onClick={() => submit(false)}>{soldOut || chosen?.stock === 0 ? "Sold out" : busy ? "Adding…" : "Add to bag"}</button>
        {!compact && !soldOut && <button type="button" className="btn btn-line" disabled={busy || chosen?.stock === 0} onClick={() => submit(true)}>Buy now</button>}
      </div>
      {away && !compact && !soldOut && (
        <div className="quick-bar"><p className="min-w-0 text-sm"><span className="block truncate font-medium">{product.name}</span>{formatPaise(chosen?.price ?? base)}{size && `, ${size}`}</p>
          <button type="button" className="btn btn-sm flex-none" disabled={busy || chosen?.stock === 0} onClick={() => submit(false)} aria-label={chosen ? `Add ${product.name} to bag` : undefined}>{chosen ? "Add" : "Choose a size"}</button></div>
      )}
    </div>
  );
}

export function ProductView({ product, children }: { product: Product; children: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [big, setBig] = useState(false);
  const images = product.images;
  const strip = useRef<HTMLUListElement>(null);
  const go = (i: number) => { const n = (i + images.length) % images.length; setActive(n); setBig(false); };
  const show = (color: string) => {
    const i = images.findIndex((m) => m.color && m.color === color);
    if (i >= 0) strip.current?.children[i]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1.45fr)_minmax(22rem,1fr)] lg:gap-14">
      <div className="max-lg:-mx-[5.1vw]">
        <ul ref={strip} className={`flex snap-x snap-mandatory overflow-x-auto lg:grid lg:gap-4 lg:overflow-visible ${images.length > 1 ? "lg:grid-cols-2" : ""}`}
          onScroll={(e) => { const el = e.currentTarget; if (el.scrollWidth > el.clientWidth) setActive(Math.round(el.scrollLeft / el.clientWidth)); }}>
          {images.map((m, i) => (
            <li key={m.url + i} className={`w-full flex-none snap-start ${images.length % 2 === 1 && i === 0 ? "lg:col-span-2" : ""}`}>
              <button type="button" className="relative block aspect-[4/5] w-full cursor-zoom-in bg-paper" onClick={() => { setActive(i); setZoom(true); }} aria-label={`Enlarge image ${i + 1} of ${images.length}`}>
                <Image src={m.url} alt={m.alt || product.name} fill priority={i === 0} quality={85} sizes="(max-width: 1024px) 100vw, 58vw" className="object-cover" />
              </button>
            </li>))}
          {images.length === 0 && <li className="grid aspect-[4/5] w-full place-items-center bg-paper text-muted lg:col-span-2">Photographs coming soon</li>}
        </ul>
        {images.length > 1 && <p className="px-5 pt-3 text-sm text-muted lg:hidden" aria-hidden>{active + 1} of {images.length}</p>}
      </div>
      <div className="pt-8 lg:sticky lg:top-24 lg:self-start lg:pt-0">
        <div className="flex items-start justify-between gap-4"><h1 className="text-[clamp(2.5rem,1.8rem+2vw,3.75rem)] leading-[0.95]">{product.name}</h1><SaveButton id={product.id} name={product.name} className="-mt-1 -mr-3" /></div>
        <p className="mt-2 text-lg"><Price price={product.price} sale={product.sale} /></p>
        {product.summary && <p className="mt-5">{product.summary}</p>}
        <div className="mt-8"><PurchasePanel product={product} onColor={show} /></div>
        {children}
      </div>
      <Dialog open={zoom} onClose={() => { setZoom(false); setBig(false); }} label={`${product.name}, large images`} className="sheet sheet-full">
        {zoom && images[active] && (
          <div className="flex h-dvh flex-col" onKeyDown={(e) => { if (e.key === "ArrowRight") go(active + 1); if (e.key === "ArrowLeft") go(active - 1); }}>
            <div className="flex items-center justify-between px-4 py-2"><p className="text-sm">{active + 1} of {images.length}</p>
              <div className="flex">{images.length > 1 && <><button type="button" className="icon-btn" onClick={() => go(active - 1)} aria-label="Previous image"><ChevronLeft strokeWidth={1.5} /></button><button type="button" className="icon-btn" onClick={() => go(active + 1)} aria-label="Next image"><ChevronRight strokeWidth={1.5} /></button></>}<CloseButton onClick={() => { setZoom(false); setBig(false); }} /></div></div>
            <div className="flex-1 overflow-auto bg-mist"><button type="button" onClick={() => setBig((b) => !b)} aria-label={big ? "Zoom out" : "Zoom in"} className={`relative block ${big ? "h-[220%] w-[220%] cursor-zoom-out" : "h-full w-full cursor-zoom-in"}`}>
              <Image src={images[active].url} alt={images[active].alt || product.name} fill quality={85} sizes={big ? "220vw" : "100vw"} className="object-contain" /></button></div>
          </div>)}
      </Dialog>
    </div>
  );
}
