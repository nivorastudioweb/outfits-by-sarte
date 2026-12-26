import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Star } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { HeroMedia } from "@/components/HeroMedia";
import { EditorialFeature, HeroMotion, Reveal } from "@/components/Reveal";
import { LookbookGallery } from "@/components/LookbookGallery";
import { boutique, directionsUrl, editorialStories, galleryItems, whatsappUrl } from "@/lib/content";

export const metadata = {
  title: "Fashion, thoughtfully discovered",
  description: "Explore the editorial lookbook of Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar. Contact the boutique about current pieces.",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <HeroMotion>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow" data-hero-copy>Curated fashion · Srinagar</p>
            <h1 id="hero-title" data-hero-copy>DRESS BEYOND<br />THE EXPECTED.</h1>
            <p className="hero-description" data-hero-copy>Discover a world of distinctive fashion and thoughtfully curated ensembles.</p>
            <div className="hero-actions" data-hero-copy>
              <ActionLink href="/collections" tone="light">Explore collections</ActionLink>
              <ActionLink href="/about" variant="text" tone="light" arrow="up-right">Discover SARTÉ</ActionLink>
            </div>
            <div className="hero-bottom-note" data-hero-copy><span>Rajbagh, Srinagar</span><span className="hero-rule" /><span>01 — 05</span></div>
          </div>
          <div className="hero-image" data-hero-visual>
            <div className="hero-media-motion">
              <Image src="/images/teal-velvet.png" alt="A teal velvet ensemble with intricate gold-toned embroidery, photographed in profile" fill priority sizes="100vw" />
              <HeroMedia />
            </div>
            <div className="hero-image-caption"><span>THE SARTÉ LOOKBOOK</span><span>01 / 05</span></div>
          </div>
          <a className="hero-scroll" href="#introduction"><ArrowDown size={15} aria-hidden="true" /><span>Scroll to discover</span></a>
        </section>
      </HeroMotion>

      <section className="intro-section section-pad" id="introduction">
        <Reveal className="intro-image-wrap" mode="image">
          <div className="intro-image image-frame">
            <Image src="/images/teal-seated.png" alt="Teal and midnight blue ensemble with ornate neckline and sleeve trim" fill sizes="(max-width: 760px) 90vw, 42vw" />
          </div>
          <span className="image-side-note">A considered point of view</span>
        </Reveal>
        <Reveal className="intro-copy" delay={0.08}>
          <p className="eyebrow">The SARTÉ experience</p>
          <h2>Fashion,<br /><em>thoughtfully</em><br />discovered.</h2>
          <p className="body-copy">Explore a curated boutique experience where distinctive ensembles and considered details take centre stage.</p>
          <Link href="/about" className="text-link link-underlined">A little about SARTÉ <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </Reveal>
      </section>

      <section className="collections-section section-pad section-paper">
        <Reveal className="section-heading-row">
          <div>
            <p className="eyebrow">The collections</p>
            <h2>Find your<br /><em>own expression.</em></h2>
          </div>
          <div className="heading-aside"><p>Explore a few visual stories from the boutique. Ask us what is currently available.</p><Link href="/collections" className="text-link">View all edits <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
        </Reveal>
        <div className="story-grid">
          {editorialStories.map((story, index) => (
            <Reveal key={story.slug} className={`story-card story-card-${index + 1}`} delay={index * 0.06} mode="image">
              <Link href={`/collections/${story.slug}`} className="story-link">
                <div className="story-image image-frame story-image-swap">
                  <Image className="story-image-primary" src={story.image} alt={story.alt} fill sizes="(max-width: 760px) 88vw, 40vw" />
                  <Image className="story-image-secondary" src={story.secondaryImage} alt="" aria-hidden="true" fill sizes="(max-width: 760px) 88vw, 40vw" />
                </div>
                <div className="story-meta"><div><span className="story-note">{story.note}</span><h3>{story.title}</h3></div><span className="round-arrow"><ArrowUpRight size={17} aria-hidden="true" /></span></div>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="availability-note">Images are an editorial view of pieces photographed for SARTÉ. Please enquire to confirm current availability.</p>
      </section>

      <EditorialFeature>
        <div className="feature-image image-frame">
          <Image src="/images/red-ensemble.png" alt="A flowing red ensemble with dark embroidered details in a warm boutique interior" fill sizes="100vw" />
          <div className="feature-shade" />
        </div>
        <Reveal className="feature-copy">
          <p className="eyebrow light">A SARTÉ editorial</p>
          <h2>Beyond<br />the ordinary.</h2>
          <p>Distinctive colour. Considered detail. A look that feels entirely your own.</p>
          <ActionLink href="/lookbook" tone="light">Enter the lookbook</ActionLink>
        </Reveal>
        <span className="feature-index">S / 02</span>
      </EditorialFeature>

      <section className="details-section section-pad">
        <Reveal className="details-heading">
          <p className="eyebrow">A closer look</p>
          <h2>It’s all in<br /><em>the details.</em></h2>
          <p className="body-copy">Explore embroidery, texture and finish in the pieces pictured.</p>
        </Reveal>
        <div className="details-images">
          <Reveal className="detail-image detail-image-main image-frame" mode="image"><Image src="/images/navy-detail.png" alt="Gold and green embroidery on the neckline and front of a navy outfit" fill sizes="(max-width: 760px) 78vw, 38vw" /></Reveal>
          <Reveal className="detail-image detail-image-secondary image-frame" delay={0.1} mode="image"><Image src="/images/red-detail.png" alt="Gold embroidery on black trim against vivid red fabric" fill sizes="(max-width: 760px) 48vw, 25vw" /></Reveal>
          <span className="detail-caption">Thread, colour, finish</span>
        </div>
      </section>

      <section className="lookbook-teaser section-pad section-paper">
        <Reveal className="lookbook-title-row"><div><p className="eyebrow">The lookbook</p><h2>Looks that<br /><em>stay with you.</em></h2></div><Link href="/lookbook" className="text-link">Explore every frame <ArrowUpRight size={15} aria-hidden="true" /></Link></Reveal>
        <LookbookGallery items={galleryItems.slice(0, 5)} className="home-gallery" />
      </section>

      <section className="review-section section-pad">
        <div className="review-mark" aria-hidden="true">“</div>
        <Reveal className="review-content">
          <p className="eyebrow">A note from a customer</p>
          <blockquote>“One stop shop for luxury ensemble. Irresistible collection. Handmade with love.”</blockquote>
          <div className="review-byline"><span>Sumaica Mehraj</span><span className="review-stars" aria-label="Rated 5 out of 5"><Star fill="currentColor" size={13} /><Star fill="currentColor" size={13} /><Star fill="currentColor" size={13} /><Star fill="currentColor" size={13} /><Star fill="currentColor" size={13} /></span><span>Google review</span></div>
          <Link href="/reviews" className="review-more">5.0 / 5 <span>from 1 review</span> <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </Reveal>
      </section>

      <section className="visit-section">
        <div className="visit-photo image-frame"><Image src="/images/navy-balcony.png" alt="Navy embroidered outfit photographed in the boutique's wood-lined interior" fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
        <Reveal className="visit-copy">
          <p className="eyebrow">Find us in Rajbagh</p>
          <h2>Your next favourite<br /><em>find awaits.</em></h2>
          <p className="body-copy">Discover OUTFITS BY SARTÉ in Rajbagh, Srinagar.</p>
          <address>{boutique.address.replace(", India", "")}</address>
          <div className="visit-facilities"><span>In-store shopping</span><span>In-store pickup</span><span>Delivery</span></div>
          <div className="visit-actions">
            <ActionLink href={directionsUrl} target="_blank" rel="noreferrer" arrow="up-right">Get directions</ActionLink>
            <Link href={`tel:${boutique.phoneLink}`} className="text-link">Call the boutique</Link>
            <Link href={whatsappUrl("Hello, I would love to know more about the current collection at Outfits by SARTÉ.")} target="_blank" rel="noreferrer" className="text-link">Enquire on WhatsApp</Link>
          </div>
        </Reveal>
      </section>

      <section className="closing-line"><span>OUTFITS BY SARTÉ</span><span className="closing-serif">The art of getting dressed.</span><Link href="/contact">Come say hello <ArrowUpRight size={15} aria-hidden="true" /></Link></section>
    </>
  );
}
