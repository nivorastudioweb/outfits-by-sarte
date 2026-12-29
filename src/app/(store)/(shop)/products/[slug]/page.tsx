import { Star } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { ProductGrid, ProductView } from "@/components/product";
import { getProduct, relatedProducts } from "@/lib/catalog";
import { getContent, whatsappUrl } from "@/lib/content";
import { env } from "@/lib/env";
import { formatDay } from "@/lib/format";
import { Markdown } from "@/lib/markdown";
import { formatPaise } from "@/lib/money";
import { absolute, pageMeta, realPhotos } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };
const load = cache(async (slug: string) => (await getProduct(slug)) ?? notFound());

export async function generateMetadata({ params }: Props) {
  const p = await load((await params).slug);
  return pageMeta({ title: p.seo_title || p.name, description: p.seo_description || p.summary || `${p.name} from Outfits by SARTÉ, Srinagar.`, path: `/products/${p.slug}`, image: p.images[0]?.url });
}

export default async function ProductPage({ params }: Props) {
  const p = await load((await params).slug);
  const [related, { settings, shipping, pages }] = await Promise.all([relatedProducts(p), getContent()]);
  const inStock = p.variants.some((v) => v.stock > 0);
  const has = (slug: string) => pages.some((x) => x.slug === slug);
  const photos = realPhotos(p.images.map((x) => x.url));
  return (
    <div className="wrap pt-6">
      <div className="mb-6"><Breadcrumbs trail={[{ name: "Shop", path: "/shop" }, ...(p.category ? [{ name: p.category.name, path: `/shop/${p.category.slug}` }] : []), { name: p.name, path: `/products/${p.slug}` }]} /></div>
      <ProductView product={p}>
        <div className="mt-10 border-t border-line">
          {p.description && <Fold title="Description" open><Markdown text={p.description} /></Fold>}
          {p.fabric_care && <Fold title="Fabric and care"><Markdown text={p.fabric_care} /></Fold>}
          <Fold title="Delivery">{shipping.length ? <ul className="list-none! pl-0!">{shipping.map((s) => <li key={s.id} className="flex justify-between gap-4 py-1"><span>{s.name}{s.max_days !== null && <span className="text-muted">, {s.min_days !== null && s.min_days !== s.max_days ? `${s.min_days} to ` : ""}{s.max_days} days</span>}</span><span>{s.fee_paise ? formatPaise(s.fee_paise) : "Free"}</span></li>)}</ul> : <p>Ask the boutique about delivery and pickup for this piece.</p>}{has("shipping") && <p><Link href="/policies/shipping">Read the shipping policy</Link></p>}</Fold>
          <Fold title="Returns">{has("returns") ? <p><Link href="/policies/returns">Read the returns and refunds policy</Link></p> : <p>Ask the boutique about returns before you order.</p>}</Fold>
        </div>
        <p className="mt-6 text-sm"><a className="link" target="_blank" rel="noreferrer" href={whatsappUrl(settings.store.whatsapp, `Hello, I have a question about ${p.name}: ${env.siteUrl}/products/${p.slug}`)}>Ask the boutique about this piece</a></p>
      </ProductView>

      <section className="mt-24 border-t border-line pt-12" aria-labelledby="reviews"><h2 id="reviews" className="text-2xl">Reviews</h2>
        {p.reviews.length === 0 ? <p className="mt-4 text-muted">No reviews yet. Customers can review a piece from their account once it has been delivered.</p> : <>
          <p className="mt-3 flex items-center gap-3"><Stars value={p.rating.average} />{p.rating.average} out of 5, from {p.rating.count} {p.rating.count === 1 ? "review" : "reviews"}</p>
          <ul className="mt-8 grid gap-x-14 gap-y-10 md:grid-cols-2">{p.reviews.map((r) => <li key={r.id}><Stars value={r.rating} /><p className="mt-2 whitespace-pre-line">{r.body}</p><p className="mt-2 text-sm text-muted">{r.author_name}, {formatDay(r.created_at)}</p></li>)}</ul></>}
      </section>
      {related.length > 0 && <section className="mt-24"><h2 className="mb-8 text-3xl">You may also like</h2><ProductGrid products={related} /></section>}
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.summary || p.description || p.name, url: absolute(`/products/${p.slug}`), image: photos.length ? photos : undefined, color: list(p.variants.map((v) => v.color)), size: list(p.variants.map((v) => v.size)), sku: p.variants[0]?.sku, brand: { "@type": "Brand", name: "SARTÉ" }, category: p.category?.name,
        review: p.reviews.length ? p.reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.author_name }, datePublished: new Date(r.created_at).toISOString().slice(0, 10), reviewBody: r.body, reviewRating: { "@type": "Rating", ratingValue: r.rating } })) : undefined,
        aggregateRating: p.rating.count ? { "@type": "AggregateRating", ratingValue: p.rating.average, reviewCount: p.rating.count } : undefined,
        offers: { "@type": "Offer", url: `${env.siteUrl}/products/${p.slug}`, priceCurrency: "INR", price: ((p.sale ?? p.price) / 100).toFixed(2),
          priceSpecification: p.sale ? { "@type": "UnitPriceSpecification", priceType: "https://schema.org/StrikethroughPrice", price: (p.price / 100).toFixed(2), priceCurrency: "INR" } : undefined, availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`, itemCondition: "https://schema.org/NewCondition", seller: { "@id": `${env.siteUrl}/#store` } } }} />
    </div>
  );
}
const list = (values: string[]) => { const all = [...new Set(values.filter(Boolean))]; return all.length ? all.join(", ") : undefined; };
function Fold({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return <details open={open} className="group border-b border-line"><summary className="flex min-h-14 list-none items-center justify-between font-display text-lg [&::-webkit-details-marker]:hidden">{title}<span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span></summary><div className="prose pb-6 text-sm">{children}</div></details>;
}
function Stars({ value }: { value: number }) {
  return <span className="inline-flex gap-0.5 text-champagne" role="img" aria-label={`${value} out of 5`}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} fill={n <= Math.round(value) ? "currentColor" : "none"} />)}</span>;
}
