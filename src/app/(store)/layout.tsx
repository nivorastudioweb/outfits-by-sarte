import Link from "next/link";
import { NewsletterForm } from "@/components/forms";
import { BagDrawer } from "@/components/bag";
import { Header } from "@/components/header";
import { JsonLd } from "@/components/json-ld";
import { StoreProvider } from "@/components/store";
import { getContent } from "@/lib/content";
import { env } from "@/lib/env";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { settings, nav, categories, pages } = await getContent();
  const { store, social, announcement } = settings;
  const shopLinks = categories.filter((c) => c.products > 0).map((c) => ({ label: c.name, url: `/shop/${c.slug}` }));
  const socials = Object.entries(social).filter(([, url]) => url.startsWith("https://"));
  const policies = pages.filter((p) => p.slug !== "size-guide");

  return (
    <StoreProvider>
      <a href="#main" className="fixed top-2 left-2 z-50 -translate-y-20 bg-velvet px-4 py-2 text-white focus:translate-y-0">Skip to content</a>
      <Header nav={nav.filter((n) => n.placement === "header")} categories={shopLinks} announcement={announcement.active && announcement.text ? announcement : null} />
      <main id="main" tabIndex={-1} className="page-in outline-none">{children}</main>
      <footer className="on-dark mt-24">
        <div className="zari" aria-hidden />
        <div className="bg-velvet-deep text-white">
          <div className="wrap grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr]">
            <div className="max-w-sm"><h2 className="text-xl">News from the boutique</h2><p className="mt-2 mb-5 text-sm text-white/80">New pieces and events, by email. Leave whenever you like.</p><NewsletterForm /></div>
            <nav aria-label="Help"><h2 className="mb-3 text-lg">Help</h2><ul className="text-sm">{nav.filter((n) => n.placement === "footer").map((n) => <li key={n.url}><Link href={n.url} className="link inline-block py-1.5">{n.label}</Link></li>)}</ul></nav>
            <nav aria-label="Shop"><h2 className="mb-3 text-lg">Shop</h2><ul className="text-sm">
              {[{ label: "All pieces", url: "/shop" }, ...shopLinks, { label: "Bestsellers", url: "/bestsellers" }, { label: "Sale", url: "/sale" }].map((l) => <li key={l.url}><Link href={l.url} className="link inline-block py-1.5">{l.label}</Link></li>)}</ul></nav>
            <div className="text-sm"><h2 className="mb-3 text-lg">Visit</h2><address className="not-italic text-white/85">{store.address}</address>
              {store.hours && <p className="mt-3 whitespace-pre-line">{store.hours}</p>}
              <p className="mt-3"><a href={`tel:${store.phone.replace(/\s/g, "")}`} className="link inline-block py-1.5">{store.phone}</a></p>
              {store.email && <p><a href={`mailto:${store.email}`} className="link inline-block py-1.5">{store.email}</a></p>}
              {socials.length > 0 && <ul className="mt-3 flex flex-wrap gap-5">{socials.map(([name, url]) => <li key={name}><a href={url} rel="noreferrer" target="_blank" className="link inline-block py-1.5 capitalize">{name}</a></li>)}</ul>}
            </div>
          </div>
          <div className="wrap flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-white/20 py-5 text-sm text-white/80">
            <p>© {new Date().getFullYear()} {store.name}{store.gstin && `. GSTIN ${store.gstin}`}</p>
            {policies.length > 0 && <ul className="flex flex-wrap gap-x-6">{policies.map((p) => <li key={p.slug}><Link href={`/policies/${p.slug}`} className="link">{p.title}</Link></li>)}</ul>}
          </div>
        </div>
      </footer>
      <BagDrawer />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ClothingStore", "@id": `${env.siteUrl}/#store`, name: store.name, url: env.siteUrl, telephone: store.phone, email: store.email || undefined, image: `${env.siteUrl}/images/teal-seated.png`, sameAs: socials.map(([, u]) => u),
        address: { "@type": "PostalAddress", streetAddress: store.address, addressLocality: "Srinagar", addressRegion: "Jammu and Kashmir", postalCode: "190008", addressCountry: "IN" } }} />
    </StoreProvider>
  );
}
