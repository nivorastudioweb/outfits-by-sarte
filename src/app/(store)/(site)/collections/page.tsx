import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/Reveal";
import { getContent } from "@/lib/content";
import { photoFor } from "@/lib/photos";

export const metadata = {
  title: "Collections",
  description: "Browse editorial fashion stories photographed for Outfits by SARTÉ in Srinagar. Enquire directly for current availability.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsPage() {
  const { collections, settings } = await getContent();
  const stories = collections.filter((c) => c.image), cover = photoFor(settings.photos, "collections-cover");
  return (
    <div className="inner-page collections-page">
      <section className="page-hero collections-page-hero">
        <div className="page-hero-copy">
          <p className="eyebrow">SARTÉ, in a few frames</p>
          <h1>Explore the<br /><em>collection.</em></h1>
          <p>Visual stories from the boutique, gathered around colour, occasion and detail.</p>
          <span className="page-count">{String(stories.length).padStart(2, "0")} editorial {stories.length === 1 ? "story" : "stories"}</span>
        </div>
        <div className="page-hero-image image-frame"><Image src={cover.url} alt={cover.alt} fill priority sizes="(max-width: 760px) 100vw, 54vw" /></div>
      </section>
      <section className="collection-list section-pad">
        <div className="collection-list-intro"><p className="eyebrow">Browse the edit</p><p className="body-copy">Each story is a view into the pieces photographed for SARTÉ. Contact the boutique to confirm what is currently available.</p></div>
        {stories.map((story, index) => (
          <Reveal key={story.slug} className={`collection-row collection-row-${index + 1}`}>
            <Link href={`/collections/${story.slug}`} className="collection-row-link">
              <span className="collection-row-number">{String(index + 1).padStart(2, "0")}</span>
              <div className="collection-row-image image-frame"><Image src={story.image!} alt={story.image_alt} fill sizes="(max-width: 760px) 42vw, 28vw" /></div>
              <div className="collection-row-copy"><span className="story-note">{story.note}</span><h2>{story.name}</h2><span className="text-link">Explore this story <ArrowRight size={15} aria-hidden="true" /></span></div>
              <span className="collection-row-arrow"><ArrowUpRight size={19} aria-hidden="true" /></span>
            </Link>
          </Reveal>
        ))}
      </section>
      <section className="collection-enquire"><p>Looking for something specific?</p><Link className="text-link link-underlined" href="/contact">Ask the boutique about current pieces <ArrowUpRight size={15} aria-hidden="true" /></Link></section>
    </div>
  );
}
