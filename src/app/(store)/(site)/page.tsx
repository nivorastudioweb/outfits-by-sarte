import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, ShoppingBag, Star } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { HeroMedia } from "@/components/HeroMedia";
import { EditorialFeature, HeroMotion, Reveal } from "@/components/Reveal";
import { Motes, Paisleys } from "@/components/graphics";
import { Band, Stitch } from "@/components/motion";
import { LookbookGallery } from "@/components/LookbookGallery";
import { Lines } from "@/components/Lines";
import { directionsUrl, getContent, oneLine, whatsappUrl } from "@/lib/content";
import { FILM_STILL, photoFor } from "@/lib/photos";
import { JsonLd } from "@/components/json-ld";
import { absolute, pageMeta } from "@/lib/seo";

export const generateMetadata = () => pageMeta({ title: "Outfits by SARTÉ | Kurtas, shawls and occasion wear in Srinagar", description: "Outfits by SARTÉ is a fashion boutique in Rajbagh, Srinagar. Discover velvet kurtas, embroidered shawls and occasion wear, and visit or message us.", path: "/" });

export default async function HomePage() {
  const { settings: { store, home, photos }, banners, collections, testimonials } = await getContent();
  const hero = banners.find((b) => b.placement === "hero");
  const heroImage = hero?.image ?? FILM_STILL.url;
  const film = heroImage === FILM_STILL.url;
  const intro = photoFor(photos, "home-intro"), detail = photoFor(photos, "home-detail-large"), closer = photoFor(photos, "home-detail-small"), visit = photoFor(photos, "home-visit");
  const feature = banners.find((b) => b.placement === "feature");
  const promos = banners.filter((b) => b.placement === "promo");
  const looks = banners.filter((b) => b.placement === "lookbook" && b.image).slice(0, 5);
  const stories = collections.filter((c) => c.featured && c.image).slice(0, 3);
  const review = testimonials[0];
  return (
    <>
      <HeroMotion>
        <section className="hero" data-film={film || undefined} aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow" data-hero-copy>Curated fashion · Srinagar</p>
            <h1 id="hero-title" data-hero-copy><Lines text={hero?.title ?? "Outfits by SARTÉ"} /></h1>
            {hero?.body && <p className="hero-description" data-hero-copy>{hero.body}</p>}
            <div className="hero-actions" data-hero-copy>
              <ActionLink href={hero?.link_url || "/collections"} tone="light">{hero?.link_label || "Explore collections"}</ActionLink>
              <ActionLink href="/about" variant="text" tone="light" arrow="up-right">Discover SARTÉ</ActionLink>
            </div>
            <div className="hero-bottom-note" data-hero-copy><span>Rajbagh, Srinagar</span><span className="hero-rule" /><span>01 — 05</span></div>
          </div>
          <div className="hero-image" data-hero-visual>
            <div className="hero-media-motion">
              <Image src={heroImage} alt={hero?.image_alt ?? ""} fill priority sizes={film ? "(max-width: 760px) 200vw, 100vw" : "100vw"} />
              {film && <HeroMedia />}
            </div>
            <div className="hero-image-caption"><span>THE SARTÉ LOOKBOOK</span><span>01 / 05</span></div>
          </div>
          <Motes n={22} />
          <Link className="shop-card" href="/shop">
            <span className="shop-card-body">
              <span className="shop-card-icon" aria-hidden="true"><ShoppingBag size={26} strokeWidth={1.6} /></span>
              <span className="shop-card-words"><strong>Shop now</strong><span>Choose your piece</span></span>
              <span className="shop-card-arrow" aria-hidden="true"><ArrowRight size={22} strokeWidth={1.8} /></span>
            </span>
          </Link>
          <a className="hero-scroll" href="#introduction"><ArrowDown size={15} aria-hidden="true" /><span>Scroll to discover</span></a>
        </section>
      </HeroMotion>

      <section className="intro-section section-pad" id="introduction">
        <Reveal className="intro-image-wrap" mode="image">
          <div className="intro-image image-frame">
            <Image src={intro.url} alt={intro.alt} fill sizes="(max-width: 760px) 90vw, 42vw" />
          </div>
          <span className="image-side-note">A considered point of view</span>
        </Reveal>
        <Reveal className="intro-copy" delay={0.08}>
          <p className="eyebrow">The SARTÉ experience</p>
          <h2>Fashion,<br /><em>thoughtfully</em><br />discovered.</h2>
          <p className="body-copy">{home.intro}</p>
          <Link href="/about" className="text-link link-underlined">A little about SARTÉ <ArrowUpRight size={15} aria-hidden="true" /></Link>
        </Reveal>
      </section>

      <Paisleys side="right" />
      <Stitch />
      <section className="collections-section section-pad section-paper">
        <Reveal className="section-heading-row">
          <div>
            <p className="eyebrow">The collections</p>
            <h2>Find your<br /><em>own expression.</em></h2>
          </div>
          <div className="heading-aside"><p>Explore a few visual stories from the boutique. Ask us what is currently available.</p><Link href="/collections" className="text-link">View all edits <ArrowUpRight size={15} aria-hidden="true" /></Link></div>
        </Reveal>
        <div className="story-grid">
          {stories.map((story, index) => (
            <Reveal key={story.slug} className={`story-card story-card-${index + 1}`} delay={index * 0.06} mode="image">
              <Link href={`/collections/${story.slug}`} className="story-link">
                <div className="story-image image-frame story-image-swap">
                  <Image className="story-image-primary" src={story.image!} alt={story.image_alt} fill sizes="(max-width: 760px) 88vw, 40vw" />
                  {story.secondary_image && <Image className="story-image-secondary" src={story.secondary_image} alt="" aria-hidden="true" fill sizes="(max-width: 760px) 88vw, 40vw" />}
                </div>
                <div className="story-meta"><div><span className="story-note">{story.note}</span><h3>{story.name}</h3></div><span className="round-arrow"><ArrowUpRight size={17} aria-hidden="true" /></span></div>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="availability-note">Images are an editorial view of pieces photographed for SARTÉ. Please enquire to confirm current availability.</p>
      </section>

      {feature?.image && <EditorialFeature>
        <div className="feature-image image-frame">
          <Image src={feature.image} alt={feature.image_alt} fill sizes="100vw" />
          <div className="feature-shade" />
        </div>
        <Reveal className="feature-copy">
          <p className="eyebrow light">A SARTÉ editorial</p>
          <h2><Lines text={feature.title} /></h2>
          {feature.body && <p>{feature.body}</p>}
          {feature.link_url && <ActionLink href={feature.link_url} tone="light">{feature.link_label || "See more"}</ActionLink>}
        </Reveal>
        <span className="feature-index">S / 02</span>
      </EditorialFeature>}

      {promos.map((promo) => (
        <section key={promo.id} className="about-visit section-pad"><div><h2><Lines text={promo.title} /></h2></div><div>{promo.body && <p className="body-copy">{promo.body}</p>}{promo.link_url && <ActionLink href={promo.link_url} variant="sculpted">{promo.link_label || "See more"}</ActionLink>}</div></section>
      ))}

      <Band words={collections.filter((c) => c.image).map((c) => c.name)} />
      <section className="details-section section-pad">
        <Reveal className="details-heading">
          <p className="eyebrow">A closer look</p>
          <h2>It’s all in<br /><em>the details.</em></h2>
          <p className="body-copy">Explore embroidery, texture and finish in the pieces pictured.</p>
        </Reveal>
        <div className="details-images">
          <Reveal className="detail-image detail-image-main image-frame" mode="image"><Image src={detail.url} alt={detail.alt} fill sizes="(max-width: 760px) 78vw, 38vw" /></Reveal>
          <Reveal className="detail-image detail-image-secondary image-frame" delay={0.1} mode="image"><Image src={closer.url} alt={closer.alt} fill sizes="(max-width: 760px) 48vw, 25vw" /></Reveal>
          <span className="detail-caption">Thread, colour, finish</span>
        </div>
      </section>

      <Paisleys side="left" />
      <Stitch line={1} />
      <section className="lookbook-teaser section-pad section-paper">
        <Reveal className="lookbook-title-row"><div><p className="eyebrow">The lookbook</p><h2>Looks that<br /><em>stay with you.</em></h2></div><Link href="/lookbook" className="text-link">Explore every frame <ArrowUpRight size={15} aria-hidden="true" /></Link></Reveal>
        <LookbookGallery items={looks} className="home-gallery" />
      </section>

      {review && <Stitch line={2} />}
      {review && <section className="review-section section-pad">
        <Motes />
        <div className="review-mark" aria-hidden="true">“</div>
        <Reveal className="review-content">
          <p className="eyebrow">A note from a customer</p>
          <blockquote>“{review.quote}”</blockquote>
          <div className="review-byline"><span>{review.author}</span>{review.rating && <span className="review-stars" role="img" aria-label={`Rated ${review.rating} out of 5`}>{Array.from({ length: review.rating }, (_, i) => <Star key={i} fill="currentColor" size={13} />)}</span>}{review.source && <span>{review.source}</span>}</div>
          <Link href="/reviews" className="review-more">{review.rating ? <>{review.rating.toFixed(1)} / 5 </> : null}<span>from {testimonials.length} {testimonials.length === 1 ? "review" : "reviews"}</span> <ArrowUpRight size={14} aria-hidden="true" /></Link>
        </Reveal>
      </section>}

      <section className="visit-section">
        <div className="visit-photo image-frame"><Image src={visit.url} alt={visit.alt} fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
        <Reveal className="visit-copy">
          <p className="eyebrow">Find us in Rajbagh</p>
          <h2>Your next favourite<br /><em>find awaits.</em></h2>
          <p className="body-copy">Discover OUTFITS BY SARTÉ in Rajbagh, Srinagar.</p>
          <address>{oneLine(store.address)}</address>
          <div className="visit-facilities"><span>In-store shopping</span><span>In-store pickup</span><span>Delivery</span></div>
          <div className="visit-actions">
            <ActionLink href={directionsUrl(store.address)} target="_blank" rel="noreferrer" arrow="up-right">Get directions</ActionLink>
            <Link href={`tel:${store.phone.replace(/\s/g, "")}`} className="text-link">Call the boutique</Link>
            <Link href={whatsappUrl(store.whatsapp, "Hello, I would love to know more about the current collection at Outfits by SARTÉ.")} target="_blank" rel="noreferrer" className="text-link">Enquire on WhatsApp</Link>
          </div>
        </Reveal>
      </section>

      <section className="closing-line"><span>OUTFITS BY SARTÉ</span><span className="closing-serif">The art of getting dressed.</span><Link href="/contact">Come say hello <ArrowUpRight size={15} aria-hidden="true" /></Link></section>
      {film && <JsonLd data={{ "@context": "https://schema.org", "@type": "VideoObject", name: "The craft behind Outfits by SARTÉ", description: "A craftsman sews burgundy cloth at a hand-turned machine, in a room of carved wood and embroidered shawls.", thumbnailUrl: absolute(FILM_STILL.url), uploadDate: "2026-12-29T00:00:00+05:30", contentUrl: absolute("/videos/craft-film.mp4") }} />}
    </>
  );
}
