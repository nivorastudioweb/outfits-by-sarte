import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "Collections", description: "Collections from Outfits by SARTÉ in Srinagar, gathered around colour, occasion and detail.", path: "/collections" });
export default async function Collections() {
  const { collections } = await getContent();
  return (
    <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "Collections", path: "/collections" }]} /><h1 className="mt-6 text-3xl">Collections</h1><p className="mt-4 max-w-xl text-lg">Gathered around colour, occasion and detail.</p>
      <ul className="mt-14 grid gap-20">{collections.map((c, i) => (
        <li key={c.id}><Link href={`/collections/${c.slug}`} className="group grid items-end gap-6 md:grid-cols-12 md:gap-10">
          <span className={`relative block aspect-[4/5] overflow-hidden bg-plaster md:col-span-7 md:aspect-[6/5] ${i % 2 ? "md:order-2" : ""}`}>{c.image && <Image src={c.image} alt={c.image_alt} fill priority={i === 0} sizes="(max-width: 768px) 100vw, 58vw" className="object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.03]" />}</span>
          <span className="block md:col-span-5"><h2 className="text-3xl">{c.name}</h2><span className="mt-3 block max-w-md">{c.description || c.note}</span><span className="link mt-5 inline-block">See the collection</span></span>
        </Link></li>))}</ul></div>
  );
}
