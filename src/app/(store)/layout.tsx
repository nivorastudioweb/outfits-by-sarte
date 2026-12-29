import Link from "next/link";
import { BagDrawer } from "@/components/bag";
import { JsonLd } from "@/components/json-ld";
import { PageThread, ThreadRing } from "@/components/motion";
import { PageStrip } from "@/components/page-buttons";
import { Stage } from "@/components/stage";
import { MobileNav, SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { StoreProvider } from "@/components/store";
import { getContent } from "@/lib/content";
import { env } from "@/lib/env";
import { photoFor } from "@/lib/photos";

/** The chrome shared by the editorial pages and the shop. */
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const { settings: { store, social, announcement, photos }, nav, pages } = await getContent();
  const links = (placement: string) => nav.filter((n) => n.placement === placement).map(({ label, url }) => ({ label, url }));
  const socials = Object.entries(social).filter(([, url]) => url.startsWith("https://")).map(([name, url]) => ({ label: name[0].toUpperCase() + name.slice(1), url }));
  const policies = pages.filter((p) => p.slug !== "size-guide").map((p) => ({ label: p.title, url: `/policies/${p.slug}` }));
  const notice = announcement.active && announcement.text;

  return (
    <StoreProvider>
      <PageThread /><Stage /><ThreadRing />
      <a className="skip-link" href="#main">Skip to content</a>
      {notice && <p className="site-notice">{announcement.link ? <Link href={announcement.link}>{announcement.text}</Link> : announcement.text}</p>}
      <SiteHeader nav={links("header")} policies={policies} />
      <main id="main">{children}</main>
      <PageStrip />
      <SiteFooter nav={links("footer")} store={store} policies={policies} socials={socials} />
      <MobileNav />
      <BagDrawer />
      <JsonLd data={{ "@context": "https://schema.org", "@type": "ClothingStore", "@id": `${env.siteUrl}/#store`, name: store.name, url: env.siteUrl, telephone: store.phone, email: store.email || undefined, image: new URL(photoFor(photos, "share").url, env.siteUrl).href, sameAs: socials.map((s) => s.url),
        address: { "@type": "PostalAddress", streetAddress: "Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh", addressLocality: "Srinagar", addressRegion: "Jammu and Kashmir", postalCode: "190008", addressCountry: "IN" } }} />
    </StoreProvider>
  );
}
