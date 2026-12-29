import type { Metadata } from "next";
import { getContent, type Settings } from "./content";
import { env } from "./env";
import { FILM_STILL, fixedPhotos, photoFor } from "./photos";

/** The picture shown when a link to the site is shared. A database problem must not take the page down with it. */
export const sharePhoto = () => getContent().then((c) => photoFor(c.settings.photos, "share"), () => fixedPhotos.share);

/** Let search results show large pictures and full descriptions. */
export const INDEX = { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } as const;

/** Titles get the shop's name added, unless they carry it already. */
export async function pageMeta({ title, description, path, image, index = true }: { title: string; description: string; path: string; image?: string | null; index?: boolean }): Promise<Metadata> {
  const images = [image || (await sharePhoto()).url], full = title.includes("SARTÉ") ? title : `${title} | Outfits by SARTÉ`;
  return {
    title: { absolute: full }, description, alternates: { canonical: path }, robots: index ? INDEX : { index: false, follow: true },
    openGraph: { title, description, url: path, siteName: "Outfits by SARTÉ", type: "website", locale: "en_IN", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

/** Each page of a long list is its own page to a search engine. A filtered, sorted or empty list is not worth finding. */
export function listMeta({ path, query, filled, title, ...rest }: { title: string; description: string; path: string; image?: string | null; query: Record<string, string | string[] | undefined>; filled: boolean }) {
  const page = /^[1-9]\d{0,2}$/.test(String(query.page)) ? Number(query.page) : 1;
  return pageMeta({ ...rest, title: page > 1 ? `${title}, page ${page}` : title, path: page > 1 ? `${path}?page=${page}` : path, index: filled && !Object.keys(query).some((k) => k !== "page") });
}

export const absolute = (url: string) => (url.startsWith("/") ? env.siteUrl + url : url);
/** Placeholders tell the owner what to change. They are not pictures of the shop, so search engines never get them. */
export const realPhotos = (urls: (string | null | undefined)[]) => urls.filter((u): u is string => !!u && !u.startsWith("/images/placeholder-")).map(absolute);

const store = () => ({ "@id": `${env.siteUrl}/#store` });
const site = () => ({ "@id": `${env.siteUrl}/#website` });

/** The shop and the website, described once and referred to by every page. */
export function siteData({ store: s, photos }: Settings, socials: string[]) {
  return { "@context": "https://schema.org", "@graph": [
    { "@type": "ClothingStore", ...store(), name: s.name, alternateName: ["SARTÉ", "Outfits by Sarte"], url: env.siteUrl, telephone: s.phone, email: s.email || undefined, logo: absolute("/icon.svg"),
      image: realPhotos([photoFor(photos, "share").url, FILM_STILL.url]).slice(0, 1), description: "Fashion boutique in Rajbagh, Srinagar, for kurtas, shawls and embroidered occasion wear.",
      currenciesAccepted: "INR", vatID: s.gstin || undefined, sameAs: socials.length ? socials : undefined, hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`OUTFITS BY SARTÉ, ${s.address.split(/\s*\n\s*/).join(" ")}, India`)}`,
      address: { "@type": "PostalAddress", streetAddress: "Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh", addressLocality: "Srinagar", addressRegion: "Jammu and Kashmir", postalCode: "190008", addressCountry: "IN" },
      contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: s.phone, email: s.email || undefined, areaServed: "IN" } },
    { "@type": "WebSite", ...site(), url: env.siteUrl, name: s.name, alternateName: "SARTÉ", inLanguage: "en-IN", publisher: store(), potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${env.siteUrl}/shop?q={search_term_string}` }, "query-input": "required name=search_term_string" } },
  ] };
}
/** What kind of page this is, and what it is about. */
export const pageData = (type: "AboutPage" | "ContactPage" | "CollectionPage", name: string, path: string, more: object = {}) => ({ "@context": "https://schema.org", "@type": type, name, url: env.siteUrl + path, inLanguage: "en-IN", isPartOf: site(), about: store(), ...more });
export const itemList = (items: { name: string; path: string }[], from = 0) => ({ "@type": "ItemList", numberOfItems: items.length, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: from + i + 1, name: x.name, url: env.siteUrl + x.path })) });
