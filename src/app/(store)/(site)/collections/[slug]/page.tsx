import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Reveal } from "@/components/Reveal";
import { ProductGrid } from "@/components/product";
import { listProducts } from "@/lib/catalog";
import { JsonLd } from "@/components/json-ld";
import { getContent, whatsappUrl } from "@/lib/content";
import { absolute, itemList, pageData, pageMeta } from "@/lib/seo";

const find = async (slug: string) => (await getContent()).collections.find((item) => item.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = await find(slug);
  return story ? pageMeta({ title: `${story.name}: ${story.note.charAt(0).toLowerCase()}${story.note.slice(1)}`.replace(/: $/, ""), description: `${story.note ? `${story.note}. ` : ""}Explore this story from Outfits by SARTÉ in Srinagar, and ask the boutique about the pieces in it.`, path: `/collections/${story.slug}`, image: story.image }) : {};
}

export default async function EditorialStoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [story, { settings }] = await Promise.all([find(slug), getContent()]);
  if (!story) notFound();
  const { items } = await listProducts({ collection: slug, perPage: 48 });
  return (
    <article className="inner-page story-page">
      <div className="story-back"><Link href="/collections"><ArrowLeft size={15} aria-hidden="true" /> All stories</Link></div>
      <section className="story-detail-hero">
        <Reveal className="story-detail-copy"><p className="eyebrow">A SARTÉ editorial</p><h1>{story.name}</h1><p className="story-note">{story.note}</p><p className="body-copy">{story.description}</p><ActionLink className="story-detail-action" href={`/contact?edit=${encodeURIComponent(story.name)}`} arrow="up-right">Enquire about this edit</ActionLink></Reveal>
        <div className="story-detail-image image-frame">{story.image && <Image src={story.image} alt={story.image_alt} fill priority sizes="(max-width: 760px) 100vw, 58vw" />}</div>
      </section>
      {items.length > 0 && <section className="ui wrap py-20" aria-labelledby="pieces"><p className="eyebrow">Available now</p><h2 id="pieces" className="mb-10 text-3xl">Pieces in <em>this edit.</em></h2><ProductGrid products={items} /></section>}
      {story.secondary_image && <section className="story-detail-secondary section-pad"><div className="secondary-image image-frame"><Image src={story.secondary_image} alt={story.secondary_alt} fill sizes="(max-width: 760px) 85vw, 38vw" /></div><div><p className="eyebrow">The collection, considered</p><h2>Seen from<br /><em>another angle.</em></h2><p className="body-copy">{items.length > 0 ? "The pieces above can be ordered online. Contact the boutique about anything else you see pictured." : "This page is an editorial photo story, not a live inventory listing. Please contact the boutique for current availability and details."}</p><Link href="/lookbook" className="text-link link-underlined">Continue to the lookbook <ArrowUpRight size={15} aria-hidden="true" /></Link></div></section>}
      <div className="story-contact-band"><span>Curious about this look?</span><Link href={whatsappUrl(settings.store.whatsapp, `Hello, I am interested in the “${story.name}” edit from Outfits by SARTÉ. Could you please share more details about current availability and pricing?`)} target="_blank" rel="noreferrer">Enquire on WhatsApp <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
      <JsonLd data={pageData("CollectionPage", story.name, `/collections/${slug}`, { description: story.description || undefined, mainEntity: items.length ? itemList(items.map((p) => ({ name: p.name, path: `/products/${p.slug}` }))) : undefined,
        breadcrumb: { "@type": "BreadcrumbList", itemListElement: [["Home", "/"], ["Collections", "/collections"], [story.name, `/collections/${slug}`]].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: absolute(path) })) } })} />
    </article>
  );
}
