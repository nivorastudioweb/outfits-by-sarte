import Image from "next/image";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductGrid } from "@/components/product";
import { listProducts } from "@/lib/catalog";
import { getContent, whatsappUrl } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
type Props = { params: Promise<{ slug: string }> };
const find = async (slug: string) => (await getContent()).collections.find((c) => c.slug === slug) ?? notFound();
export async function generateMetadata({ params }: Props) {
  const c = await find((await params).slug);
  return pageMeta({ title: c.name, description: `${c.description || c.note} From Outfits by SARTÉ, Srinagar.`, path: `/collections/${c.slug}`, image: c.image });
}
export default async function CollectionPage({ params }: Props) {
  const c = await find((await params).slug);
  const [{ items }, { settings }] = await Promise.all([listProducts({ collection: c.slug, perPage: 48 }), getContent()]);
  return (
    <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Collections", path: "/collections" }, { name: c.name, path: `/collections/${c.slug}` }]} />
      <div className="mt-8 grid gap-6 md:grid-cols-12 md:gap-10">
        {c.image && <div className="relative aspect-[4/5] bg-plaster md:col-span-7"><Image src={c.image} alt={c.image_alt} fill priority quality={85} sizes="(max-width: 768px) 100vw, 58vw" className="object-cover" /></div>}
        <div className="flex flex-col justify-between gap-12 md:col-span-5"><div><h1 className="text-3xl">{c.name}</h1><p className="mt-5 max-w-md text-lg">{c.description}</p></div>
          {c.secondary_image && <div className="relative aspect-[4/5] w-4/5 self-end bg-plaster"><Image src={c.secondary_image} alt={c.secondary_alt} fill sizes="(max-width: 768px) 80vw, 33vw" className="object-cover" /></div>}</div></div>
      <section className="mt-24" aria-label={`Pieces in ${c.name}`}>{items.length > 0 ? <><h2 className="mb-8 text-3xl">Shop the collection</h2><ProductGrid products={items} /></> : (
        <div className="grid gap-6 bg-plaster p-8 md:grid-cols-[1fr_auto] md:items-center md:p-14"><div><h2 className="text-2xl">Ask about this collection</h2><p className="mt-2 max-w-lg">These pieces are not in the online shop yet. The boutique can tell you what is available now.</p></div>
          <a className="btn" target="_blank" rel="noreferrer" href={whatsappUrl(settings.store.whatsapp, `Hello, I am interested in “${c.name}” from Outfits by SARTÉ. What is available at the moment?`)}>Message on WhatsApp</a></div>)}</section></div>
  );
}
