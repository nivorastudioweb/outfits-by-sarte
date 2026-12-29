"use client";
import Image from "next/image";
import { startTransition, useActionState, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { saveProduct } from "@/actions/admin";
import { slugify } from "@/lib/format";
import type { FormState } from "@/lib/schemas";
import { Field } from "../forms";
import { upload } from "./image";

export type EditVariant = { id: string; sku: string; size: string; color: string; color_hex: string; price: string; stock: string; loaded: number; low_stock_at: string; active: boolean };
export type EditProduct = {
  id: string; name: string; slug: string; summary: string; description: string; fabric_care: string; category_id: string; price: string; sale_price: string;
  status: string; featured: boolean; seo_title: string; seo_description: string; collections: string[];
  images: { url: string; alt: string; color: string }[]; variants: EditVariant[];
};

export function ProductForm({ product, categories, collections, justSaved }: { product: EditProduct; categories: { id: string; name: string }[]; collections: { id: string; name: string }[]; justSaved?: boolean }) {
  const [p, setP] = useState(product);
  const [state, run, busy] = useActionState(saveProduct, (justSaved ? { ok: true, message: "Saved." } : {}) as FormState);
  const [note, setNote] = useState("");
  const [bulk, setBulk] = useState({ sizes: "", colors: "" });
  const key = useRef(0);
  const [ids, setIds] = useState(() => product.variants.map((v) => v.id));
  const set = <K extends keyof EditProduct>(k: K, v: EditProduct[K]) => setP((old) => ({ ...old, [k]: v }));
  const text = (k: "name" | "slug" | "summary" | "description" | "fabric_care" | "price" | "sale_price" | "seo_title" | "seo_description") => ({ name: k, value: p[k], error: state.errors?.[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value) });
  const image = (i: number, change: Partial<EditProduct["images"][0]>) => set("images", p.images.map((m, j) => (j === i ? { ...m, ...change } : m)));
  const swap = (i: number, j: number) => { const list = [...p.images]; [list[i], list[j]] = [list[j], list[i]]; set("images", list); };
  const variant = (i: number, change: Partial<EditVariant>) => set("variants", p.variants.map((v, j) => (j === i ? { ...v, ...change } : v)));
  const add = (rows: Partial<EditVariant>[]) => {
    set("variants", [...p.variants, ...rows.map((r) => ({ id: "", sku: "", size: "", color: "", color_hex: "", price: "", stock: "0", loaded: 0, low_stock_at: "2", active: true, ...r }))]);
    setIds((old) => [...old, ...rows.map(() => `new-${key.current++}`)]);
  };
  const generate = () => {
    const list = (s: string) => [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))];
    const sizes = list(bulk.sizes), colors = list(bulk.colors), base = (p.slug || slugify(p.name) || "piece").toUpperCase().slice(0, 30);
    const rows = (colors.length ? colors : [""]).flatMap((color) => (sizes.length ? sizes : [""]).map((size) => ({ size, color, color_hex: p.variants.find((v) => v.color === color)?.color_hex ?? "", sku: [base, slugify(color).toUpperCase(), slugify(size).toUpperCase()].filter(Boolean).join("-") })))
      .filter((r) => (r.size || r.color) && !p.variants.some((v) => v.size === r.size && v.color === r.color));
    if (rows.length) { add(rows); setBulk({ sizes: "", colors: "" }); }
  };
  async function files(list: FileList | null) {
    if (!list?.length) return;
    const chosen = [...list]; const done: EditProduct["images"] = [];
    for (const [i, file] of chosen.entries()) {
      setNote(`Uploading ${i + 1} of ${chosen.length}…`);
      try { done.push({ url: await upload(file), alt: "", color: "" }); } catch (error) { setNote((error as Error).message); setP((old) => ({ ...old, images: [...old.images, ...done] })); return; }
    }
    setP((old) => ({ ...old, images: [...old.images, ...done] }));
    setNote(`${done.length === 1 ? "Photograph" : `${done.length} photographs`} uploaded. Save to keep ${done.length === 1 ? "it" : "them"}.`);
  }
  const box = "grid gap-5 border border-line bg-white p-5 md:p-7", cell = "input min-h-11! px-2! py-1! text-sm!";
  // The server returns fresh ids and stock after a save, so the page remounts this form then.
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); const data = new FormData(); data.set("id", p.id); data.set("product", JSON.stringify({ ...p, slug: p.slug || slugify(p.name) })); startTransition(() => run(data)); }} className="grid gap-6">
      <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
        <div className="grid min-w-0 content-start gap-6">
          <section className={box}><h2 className="text-xl">Details</h2>
            <Field label="Name" {...text("name")} maxLength={160} />
            <Field label="Short description" as="textarea" {...text("summary")} maxLength={300} hint="One or two sentences beside the photographs." />
            <Field label="Full description" as="textarea" {...text("description")} hint="Leave a blank line between paragraphs. Start a line with a hyphen for a list." />
            <Field label="Fabric and care" as="textarea" {...text("fabric_care")} />
          </section>
          <section className={box}><div><h2 className="text-xl">Photographs</h2><p className="hint mt-1">The first is the main one. JPG, PNG, WebP or AVIF, up to 4 MB each.</p></div>
            {p.images.length > 0 && <ul className="grid gap-4">{p.images.map((m, i) => <li key={m.url} className="flex gap-4 border-b border-line pb-4">
              <span className="relative block aspect-[4/5] w-20 flex-none bg-paper"><Image src={m.url} alt="" fill sizes="5rem" className="object-cover" /></span>
              <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[1fr_9rem]"><Field label="Describe the photograph" name={`alt-${i}`} value={m.alt} maxLength={200} onChange={(e) => image(i, { alt: e.target.value })} /><Field label="Shows colour" as="select" name={`color-${i}`} value={m.color} onChange={(e) => image(i, { color: e.target.value })}><option value="">Any</option>{[...new Set([...p.variants.map((v) => v.color), m.color].filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</Field></div>
              <div className="flex flex-none flex-col"><button type="button" className="icon-btn disabled:opacity-30" disabled={i === 0} onClick={() => swap(i, i - 1)} aria-label={`Move photograph ${i + 1} up`}><ArrowUp size={16} /></button><button type="button" className="icon-btn disabled:opacity-30" disabled={i === p.images.length - 1} onClick={() => swap(i, i + 1)} aria-label={`Move photograph ${i + 1} down`}><ArrowDown size={16} /></button><button type="button" className="icon-btn text-red" onClick={() => set("images", p.images.filter((_, j) => j !== i))} aria-label={`Remove photograph ${i + 1}`}><Trash2 size={16} /></button></div></li>)}</ul>}
            <div className="field"><label htmlFor="photos">Add photographs</label><input id="photos" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif" className="max-w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:border file:border-solid file:border-line file:bg-white file:px-4" onChange={async (e) => { const el = e.target; await files(el.files); el.value = ""; }} /><p role="status" className="hint">{note}</p></div>
          </section>
          <section className={box}><div><h2 className="text-xl">Sizes, colours and stock</h2><p className="hint mt-1">Each row is one thing you can sell. Leave its price empty to use the main price.</p></div>
            {p.variants.length > 0 && <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Options"><table className="table min-w-[46rem]"><thead><tr><th scope="col">Size</th><th scope="col">Colour</th><th scope="col">Swatch</th><th scope="col">SKU</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">Low at</th><th scope="col">Sell</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead><tbody>{p.variants.map((v, i) => { const n = `option ${i + 1}`; return <tr key={ids[i] || i}>
              <td className="pr-2!"><input aria-label={`Size, ${n}`} className={cell} value={v.size} maxLength={40} onChange={(e) => variant(i, { size: e.target.value })} /></td>
              <td className="pr-2!"><input aria-label={`Colour, ${n}`} className={cell} value={v.color} maxLength={40} onChange={(e) => variant(i, { color: e.target.value })} /></td>
              <td className="pr-2!"><input aria-label={`Swatch, ${n}`} type="color" className="h-11 w-11 border border-line" value={v.color_hex || "#ffffff"} onChange={(e) => set("variants", p.variants.map((x) => (x.color === v.color ? { ...x, color_hex: e.target.value } : x)))} /></td>
              <td className="pr-2!"><input aria-label={`SKU, ${n}`} className={`${cell} min-w-44`} value={v.sku} maxLength={64} onChange={(e) => variant(i, { sku: e.target.value })} /></td>
              <td className="pr-2!"><input aria-label={`Price, ${n}`} className={`${cell} w-24!`} inputMode="decimal" value={v.price} onChange={(e) => variant(i, { price: e.target.value })} /></td>
              <td className="pr-2!"><input aria-label={`Stock, ${n}`} className={`${cell} w-20!`} inputMode="numeric" value={v.stock} onChange={(e) => variant(i, { stock: e.target.value })} /></td>
              <td className="pr-2!"><input aria-label={`Low stock level, ${n}`} className={`${cell} w-16!`} inputMode="numeric" value={v.low_stock_at} onChange={(e) => variant(i, { low_stock_at: e.target.value })} /></td>
              <td className="pr-2!"><input aria-label={`Sell ${n}`} type="checkbox" className="h-5 w-5 accent-wine" checked={v.active} onChange={(e) => variant(i, { active: e.target.checked })} /></td>
              <td className="pr-0!"><button type="button" className="icon-btn text-red" aria-label={`Remove ${n}`} onClick={() => { set("variants", p.variants.filter((_, j) => j !== i)); setIds((old) => old.filter((_, j) => j !== i)); }}><Trash2 size={16} /></button></td></tr>; })}</tbody></table></div>}
            <fieldset className="grid gap-4 bg-mist p-4"><legend className="sr-only">Add several options</legend><div className="grid gap-4 sm:grid-cols-2"><Field label="Sizes" name="bulk-sizes" placeholder="XS, S, M, L" value={bulk.sizes} onChange={(e) => setBulk({ ...bulk, sizes: e.target.value })} /><Field label="Colours" name="bulk-colors" placeholder="Teal, Navy" value={bulk.colors} onChange={(e) => setBulk({ ...bulk, colors: e.target.value })} /></div><div className="flex flex-wrap gap-3"><button type="button" className="btn btn-line btn-sm" onClick={generate}>Add these options</button><button type="button" className="btn btn-line btn-sm" onClick={() => add([{ sku: `${(p.slug || slugify(p.name) || "piece").toUpperCase().slice(0, 40)}-${p.variants.length + 1}` }])}>Add one empty row</button></div></fieldset>
          </section>
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <section className={box}><h2 className="text-xl">Selling</h2>
            <Field label="Status" as="select" name="status" value={p.status} onChange={(e) => set("status", e.target.value)} hint={p.status === "published" ? "On the site and for sale." : p.status === "draft" ? "Only staff can see it." : "Taken off the site. Past orders keep it."}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></Field>
            <Field label="Price in rupees" inputMode="decimal" {...text("price")} /><Field label="Sale price in rupees" inputMode="decimal" {...text("sale_price")} hint="Leave empty when it is not on sale." />
            <label className="check"><input type="checkbox" checked={p.featured} onChange={(e) => set("featured", e.target.checked)} />Featured piece</label>
          </section>
          <section className={box}><h2 className="text-xl">Where it belongs</h2>
            <Field label="Category" as="select" name="category_id" value={p.category_id} onChange={(e) => set("category_id", e.target.value)}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Field>
            <fieldset className="grid gap-2"><legend className="mb-2 text-sm font-medium">Collections</legend>{collections.map((c) => <label key={c.id} className="check"><input type="checkbox" checked={p.collections.includes(c.id)} onChange={(e) => set("collections", e.target.checked ? [...p.collections, c.id] : p.collections.filter((x) => x !== c.id))} />{c.name}</label>)}</fieldset>
          </section>
          <section className={box}><h2 className="text-xl">Search engines</h2><Field label="Web address" {...text("slug")} placeholder={slugify(p.name)} hint={`/products/${p.slug || slugify(p.name) || "…"}`} /><Field label="Title in search results" {...text("seo_title")} maxLength={120} hint="Leave empty to use the name." /><Field label="Description in search results" as="textarea" {...text("seo_description")} maxLength={300} hint="Leave empty to use the short description." /></section>
        </div>
      </div>
      <div className="sticky bottom-0 z-10 -mx-5 flex flex-wrap items-center gap-5 border-t border-line bg-ivory px-5 py-4 md:-mx-10 md:px-10"><button className="btn" disabled={busy} data-busy={busy || undefined}>{busy ? "Saving…" : "Save"}</button>
        <div role="status" className="min-w-0 text-sm">{state.message && <p className={state.ok ? "text-ok" : "error"}>{state.message}</p>}{state.errors && <ul className="error">{[...new Set(Object.values(state.errors))].map((m) => <li key={m}>{m}</li>)}</ul>}</div></div>
    </form>
  );
}
