import Image from "next/image";
import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getContent } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
export const metadata = pageMeta({ title: "About the boutique", description: "Outfits by SARTÉ is a fashion boutique in Rajbagh, Srinagar, with a considered selection of velvet, embroidered and occasion wear.", path: "/about" });
export default async function About() {
  const { settings: { home } } = await getContent();
  return (
    <div className="wrap pt-8"><Breadcrumbs trail={[{ name: "About", path: "/about" }]} />
      <div className="mt-8 grid gap-10 md:grid-cols-12"><div className="md:col-span-5"><h1 className="text-3xl">A boutique in Rajbagh, Srinagar</h1><p className="mt-8 max-w-md text-lg">{home.brand_body}</p></div>
        <div className="relative aspect-[4/5] bg-plaster md:col-span-7"><Image src="/images/navy-balcony.png" alt="Navy kurta and embroidered shawl on a wooden balcony" fill priority quality={85} sizes="(max-width: 768px) 100vw, 58vw" className="object-cover object-bottom" /></div></div>
      <div className="mt-24 grid items-center gap-10 md:grid-cols-12"><div className="relative aspect-square bg-plaster md:col-span-6"><Image src="/images/navy-detail.png" alt="Gold embroidery with a green edge along the cuffs" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" /></div>
        <div className="md:col-span-5 md:col-start-8"><h2 className="text-3xl">Made to be seen up close</h2><p className="mt-6 text-lg">Look at the cuff, the placket, the edge of a shawl. Zari, thread and beadwork reward a second look, and a third.</p><p className="mt-4">Photographs offer a first impression. For sizing, fabric or a closer view, the boutique is happy to help directly.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/contact" className="btn">Plan a visit</Link><Link href="/lookbook" className="btn btn-line">Open the lookbook</Link></div></div></div></div>
  );
}
