import Link from "next/link";
import { ArrowUpRight, MapPin, Phone, MessageCircle, Clock3 } from "lucide-react";
import { directionsUrl, getContent, oneLine, whatsappUrl } from "@/lib/content";
import { JsonLd } from "@/components/json-ld";
import { pageData, pageMeta } from "@/lib/seo";

export const generateMetadata = () => pageMeta({ title: "Visit our boutique in Rajbagh, Srinagar", description: "Find Outfits by SARTÉ on Post Office Lane, near Cafe Morals, Rajbagh, Srinagar. Get directions, call the boutique or ask a question on WhatsApp.", path: "/contact" });

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const [query, { settings: { store } }] = await Promise.all([searchParams, getContent()]);
  const edit = typeof query.edit === "string" ? query.edit.slice(0, 120) : "";
  const message = edit
    ? `Hello, I am interested in the “${edit}” edit from Outfits by SARTÉ. Could you please share more details about current availability and pricing?`
    : "Hello, I would love to know more about the current collection at Outfits by SARTÉ.";
  return (
    <div className="inner-page contact-page">
      <section className="contact-heading"><p className="eyebrow">We’d love to see you</p><h1>Come find<br /><em>your SARTÉ.</em></h1><p>For a closer look at the collection, visit the boutique in Rajbagh or get in touch.</p></section>
      <section className="contact-layout">
        <div className="contact-details">
          <div className="contact-info-block"><span className="contact-icon"><MapPin size={18} strokeWidth={1.5} aria-hidden="true" /></span><div><h2>Visit</h2><address>{oneLine(store.address)}, India</address><Link className="text-link link-underlined" href={directionsUrl(store.address)} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={14} aria-hidden="true" /></Link></div></div>
          <div className="contact-info-block"><span className="contact-icon"><Phone size={18} strokeWidth={1.5} aria-hidden="true" /></span><div><h2>Call</h2><a className="contact-phone" href={`tel:${store.phone.replace(/\s/g, "")}`}>{store.phone}</a><p className="contact-small">Please call to confirm availability before visiting.</p>{store.email && <a className="contact-phone" href={`mailto:${store.email}`}>{store.email}</a>}</div></div>
          <div className="contact-info-block"><span className="contact-icon"><MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" /></span><div><h2>Enquire</h2><p>Ask about a particular look or the pieces currently in store.</p><Link className="text-link link-underlined" href={whatsappUrl(store.whatsapp, message)} target="_blank" rel="noreferrer">Open WhatsApp <ArrowUpRight size={14} aria-hidden="true" /></Link></div></div>
          <div className="contact-info-block"><span className="contact-icon"><Clock3 size={18} strokeWidth={1.5} aria-hidden="true" /></span><div><h2>Shopping</h2><p>In-store shopping, in-store pickup and delivery are available. Ask the boutique about arrangements.</p>{store.hours && <p className="whitespace-pre-line">{store.hours}</p>}</div></div>
        </div>
        <div className="map-panel"><iframe title="Map showing the area around Outfits by SARTÉ in Rajbagh, Srinagar" src={`https://www.google.com/maps?q=${encodeURIComponent(`OUTFITS BY SARTÉ, ${oneLine(store.address)}, India`)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen /><div className="map-caption"><span>OUTFITS BY SARTÉ · RAJBAGH</span><Link href={directionsUrl(store.address)} target="_blank" rel="noreferrer" aria-label="Open directions to Outfits by SARTÉ in Google Maps"><ArrowUpRight size={16} /></Link></div></div>
      </section>
      <section className="contact-bottom-note"><span>In Srinagar?</span><p>Drop by Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh.</p></section>
      <JsonLd data={pageData("ContactPage", "Visit and contact Outfits by SARTÉ", "/contact")} />
    </div>
  );
}
