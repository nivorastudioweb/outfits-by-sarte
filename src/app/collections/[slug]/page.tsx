import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Reveal } from "@/components/Reveal";
import { editorialStories, whatsappUrl } from "@/lib/content";

export function generateStaticParams() {
  return editorialStories.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = editorialStories.find((item) => item.slug === slug);
  return story ? { title: story.title, description: `${story.note}. Explore this editorial story from Outfits by SARTÉ in Srinagar.`, alternates: { canonical: `/collections/${story.slug}` } } : {};
}

export default async function EditorialStoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const story = editorialStories.find((item) => item.slug === slug);
  if (!story) notFound();
  return (
    <article className="inner-page story-page">
      <div className="story-back"><Link href="/collections"><ArrowLeft size={15} aria-hidden="true" /> All stories</Link></div>
      <section className="story-detail-hero">
        <Reveal className="story-detail-copy"><p className="eyebrow">A SARTÉ editorial</p><h1>{story.title}</h1><p className="story-note">{story.note}</p><p className="body-copy">{story.detail}</p><ActionLink className="story-detail-action" href={`/contact?edit=${encodeURIComponent(story.title)}`} arrow="up-right">Enquire about this edit</ActionLink></Reveal>
        <div className="story-detail-image image-frame"><Image src={story.image} alt={story.alt} fill priority sizes="(max-width: 760px) 100vw, 58vw" /></div>
      </section>
      <section className="story-detail-secondary section-pad"><div className="secondary-image image-frame"><Image src={story.secondaryImage} alt={story.secondaryAlt} fill sizes="(max-width: 760px) 85vw, 38vw" /></div><div><p className="eyebrow">The collection, considered</p><h2>Seen from<br /><em>another angle.</em></h2><p className="body-copy">This page is an editorial photo story, not a live inventory listing. Please contact the boutique for current availability and details.</p><Link href="/lookbook" className="text-link link-underlined">Continue to the lookbook <ArrowUpRight size={15} aria-hidden="true" /></Link></div></section>
      <div className="story-contact-band"><span>Curious about this look?</span><Link href={whatsappUrl(`Hello, I am interested in the “${story.title}” edit from Outfits by SARTÉ. Could you please share more details about current availability and pricing?`)} target="_blank" rel="noreferrer">Enquire on WhatsApp <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
    </article>
  );
}
