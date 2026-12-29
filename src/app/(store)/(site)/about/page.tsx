import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionLink } from "@/components/ActionLink";
import { Reveal } from "@/components/Reveal";
import { getContent } from "@/lib/content";
import { photoFor } from "@/lib/photos";
import { JsonLd } from "@/components/json-ld";
import { pageData, pageMeta } from "@/lib/seo";

export const generateMetadata = () => pageMeta({ title: "About our boutique in Srinagar", description: "Meet Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar, and explore its thoughtful approach to discovering distinctive ensembles.", path: "/about" });

export default async function AboutPage() {
  const { photos } = (await getContent()).settings;
  const cover = photoFor(photos, "about-cover"), wide = photoFor(photos, "about-wide");
  return (
    <div className="inner-page about-page">
      <section className="about-hero">
        <div className="about-hero-copy"><p className="eyebrow">A point of view on getting dressed</p><h1>An eye for<br /><em>the exceptional.</em></h1><p>Outfits by SARTÉ is a fashion boutique in Rajbagh, Srinagar. A place to explore distinctive ensembles, thoughtful details and pieces that feel like you.</p><ActionLink href="/collections">Explore the edit</ActionLink></div>
        <div className="about-hero-photo image-frame"><Image src={cover.url} alt={cover.alt} fill priority sizes="(max-width: 760px) 100vw, 58vw" /></div>
        <span className="about-caption">SARTÉ · RAJBAGH, SRINAGAR</span>
      </section>
      <section className="about-philosophy section-pad">
        <Reveal className="about-philosophy-lead"><p className="eyebrow">The SARTÉ experience</p><h2>Fashion,<br />thoughtfully<br /><em>discovered.</em></h2></Reveal>
        <Reveal className="about-philosophy-copy" delay={0.08}><span className="large-asterisk" aria-hidden="true">✳</span><p className="body-copy">The right piece can change the way a moment feels. SARTÉ brings a considered selection of fashion into one boutique, where you can take your time, look closer and find what speaks to you.</p><p className="body-copy">The photographs on this site offer a first look. For current pieces, sizing or pricing, the boutique is happy to help directly.</p><Link href="/contact" className="text-link link-underlined">Plan a visit or get in touch <ArrowUpRight size={15} aria-hidden="true" /></Link></Reveal>
      </section>
      <section className="about-image-story"><div className="about-story-image image-frame"><Image src={wide.url} alt={wide.alt} fill sizes="100vw" /></div><div className="about-story-overlay"><span className="eyebrow light">Made to be seen up close</span><p>Texture, colour<br />and a sense<br />of occasion.</p></div></section>
      <section className="about-visit section-pad"><div><p className="eyebrow">Come by</p><h2>Discover SARTÉ<br /><em>in person.</em></h2></div><div><p className="body-copy">Find the boutique near Cafe Morals in Rajbagh. Call ahead if you are looking for something specific.</p><ActionLink href="/contact" variant="sculpted">Visit the boutique</ActionLink></div></section>
      <JsonLd data={pageData("AboutPage", "About Outfits by SARTÉ", "/about")} />
    </div>
  );
}
