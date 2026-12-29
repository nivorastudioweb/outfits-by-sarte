import Image, { getImageProps } from "next/image";
import { Reveal } from "@/components/Reveal";
import { LookbookGallery } from "@/components/LookbookGallery";
import { getContent } from "@/lib/content";
import { photoFor, type Photo } from "@/lib/photos";
import { pageMeta } from "@/lib/seo";

export const generateMetadata = () => pageMeta({ title: "Lookbook: velvet, embroidery and occasion wear", description: "Browse the Outfits by SARTÉ lookbook: velvet, embroidered details, ceremonial dressing and two boutique films from Srinagar.", path: "/lookbook" });

/** A video cannot use the image component, so its cover asks the same service for a sensible size. */
const poster = (photo: Photo) => getImageProps({ src: photo.url, alt: "", width: 828, height: 1035 }).props.src;

export default async function LookbookPage() {
  const { banners, settings: { photos } } = await getContent(), cover = photoFor(photos, "lookbook-cover");
  const looks = banners.filter((b) => b.placement === "lookbook" && b.image);
  return (
    <div className="inner-page lookbook-page">
      <section className="lookbook-page-heading"><p className="eyebrow">A visual journal from SARTÉ</p><h1>In good<br /><em>company.</em></h1><p>Colour, texture and the details that catch your eye. Explore the SARTÉ lookbook.</p><span className="page-count">Photography · Boutique films · Details</span></section>
      <div className="lookbook-cover image-frame"><Image src={cover.url} alt={cover.alt} fill priority sizes="100vw" /><div className="lookbook-cover-caption"><span>OUTFITS BY SARTÉ</span><span>LOOKBOOK · EDITION 01</span></div></div>
      <section className="lookbook-gallery-section section-pad"><Reveal className="gallery-intro"><p className="eyebrow">The collection, in frame</p><h2>A closer look<br /><em>at SARTÉ.</em></h2><p>Tap any image to open the full view. Use the arrows or keyboard to move through the gallery.</p></Reveal><LookbookGallery items={looks} className="full-lookbook-gallery" /></section>
      <section className="film-section section-pad section-paper"><div className="film-section-heading"><div><p className="eyebrow">SARTÉ in motion</p><h2>A little movement<br /><em>changes everything.</em></h2></div><p className="body-copy">Two short films shared by the boutique. Press play to watch.</p></div><div className="film-grid">
        <figure className="film-card"><div className="film-frame"><video controls playsInline preload="metadata" poster={poster(photoFor(photos, "film-one-cover"))} aria-label="SARTÉ boutique film, first clip"><source src="/videos/sarte-film-one.mp4" type="video/mp4" />Your browser does not support this video.</video></div><figcaption><span>Film 01</span><span>Outfits by SARTÉ</span></figcaption></figure>
        <figure className="film-card film-card-offset"><div className="film-frame"><video controls playsInline preload="metadata" poster={poster(photoFor(photos, "film-two-cover"))} aria-label="SARTÉ boutique film, second clip"><source src="/videos/sarte-film-two.mp4" type="video/mp4" />Your browser does not support this video.</video></div><figcaption><span>Film 02</span><span>Outfits by SARTÉ</span></figcaption></figure>
      </div></section>
    </div>
  );
}
