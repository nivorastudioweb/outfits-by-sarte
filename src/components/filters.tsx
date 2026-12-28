"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { useState, useTransition } from "react";
import { CloseButton, Dialog } from "./dialog";

type Facets = { sizes: string[]; colors: { name: string; hex: string }[]; has_sale: boolean };

/** Filters live in the address, so a filtered page can be shared, reloaded and stepped back through. */
export function FilterBar({ facets, total }: { facets: Facets; total: number }) {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const push = (change: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params);
    change(next); next.delete("page");
    start(() => router.push(next.size ? `${path}?${next}` : path, { scroll: false }));
  };
  const toggle = (key: string, value: string) => push((p) => { const has = p.getAll(key).includes(value); const rest = p.getAll(key).filter((v) => v !== value); p.delete(key); for (const v of rest) p.append(key, v); if (!has) p.append(key, value); });
  const active = ["size", "color", "min", "max", "sale", "stock"].reduce((n, k) => n + params.getAll(k).length, 0);
  const clear = () => push((p) => ["size", "color", "min", "max", "sale", "stock"].forEach((k) => p.delete(k)));

  return (
    <div className="sticky top-[62px] z-20 border-y border-line bg-ivory md:top-[74px]" data-pending={pending || undefined}>
      <div className="wrap flex min-h-14 items-center justify-between gap-4 text-sm">
        <button type="button" className="flex min-h-11 items-center gap-2" onClick={() => setOpen(true)}><SlidersHorizontal size={18} strokeWidth={1.5} aria-hidden />Filter{active > 0 && ` (${active})`}</button>
        <p aria-live="polite" className="text-muted max-sm:hidden">{pending ? "Updating…" : `${total} ${total === 1 ? "piece" : "pieces"}`}</p>
        <label className="flex items-center gap-2">Sort
          <select className="min-h-11 bg-ivory pr-1 font-medium" value={params.get("sort") ?? "newest"} onChange={(e) => push((p) => { if (e.target.value === "newest") p.delete("sort"); else p.set("sort", e.target.value); })}>
            <option value="newest">Newest</option><option value="price-asc">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="name">Name</option>
          </select></label>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} label="Filter pieces" className="drawer drawer-left">
        <div className="flex h-18 flex-none items-center justify-between border-b border-line px-5"><h2 className="text-xl">Filter</h2><CloseButton onClick={() => setOpen(false)} label="Close filters" /></div>
        <div className="grid flex-1 content-start gap-8 overflow-y-auto p-5">
          <div className="grid gap-3">
            <label className="check"><input type="checkbox" checked={params.has("stock")} onChange={() => push((p) => { if (p.has("stock")) p.delete("stock"); else p.set("stock", "1"); })} />In stock only</label>
            {facets.has_sale && <label className="check"><input type="checkbox" checked={params.has("sale")} onChange={() => push((p) => { if (p.has("sale")) p.delete("sale"); else p.set("sale", "1"); })} />On sale</label>}
          </div>
          {facets.sizes.length > 0 && <fieldset><legend className="mb-3 font-display text-lg">Size</legend><div className="flex flex-wrap gap-2">{facets.sizes.map((s) => <label key={s} className="grid h-11 min-w-12 place-items-center border border-line px-3 has-checked:border-wine has-checked:bg-wine has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2"><input type="checkbox" className="sr-only" checked={params.getAll("size").includes(s)} onChange={() => toggle("size", s)} />{s}</label>)}</div></fieldset>}
          {facets.colors.length > 0 && <fieldset><legend className="mb-3 font-display text-lg">Colour</legend><div className="grid gap-3">{facets.colors.map((c) => <label key={c.name} className="check items-center!"><input type="checkbox" className="mt-0!" checked={params.getAll("color").includes(c.name)} onChange={() => toggle("color", c.name)} />{c.hex && <span aria-hidden className="h-5 w-5 border border-ink/20" style={{ backgroundColor: c.hex }} />}{c.name}</label>)}</div></fieldset>}
          <form key={`${params.get("min")}-${params.get("max")}`} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); push((p) => { for (const k of ["min", "max"]) { const v = String(f.get(k)).replace(/\D/g, ""); if (v) p.set(k, v); else p.delete(k); } }); }}>
            <fieldset><legend className="mb-3 font-display text-lg">Price in rupees</legend><div className="flex items-end gap-3">
              <div className="field"><label htmlFor="min">From</label><input id="min" name="min" inputMode="numeric" className="input" defaultValue={params.get("min") ?? ""} /></div>
              <div className="field"><label htmlFor="max">To</label><input id="max" name="max" inputMode="numeric" className="input" defaultValue={params.get("max") ?? ""} /></div>
              <button className="btn btn-line btn-sm h-12">Set</button></div></fieldset></form>
        </div>
        <div className="flex flex-none gap-3 border-t border-line p-5"><button type="button" className="btn btn-line flex-1" disabled={!active} onClick={clear}>Clear</button><button type="button" className="btn flex-1" onClick={() => setOpen(false)}>Show {total}</button></div>
      </Dialog>
    </div>
  );
}
