import type { Metadata } from "next";
import { SiteFooter, SiteHeader, MobileNav } from "@/components/SiteChrome";
import { boutique } from "@/lib/content";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  alternates: { canonical: "/" },
  title: {
    default: "Outfits by SARTÉ | Fashion boutique in Rajbagh, Srinagar",
    template: "%s | Outfits by SARTÉ",
  },
  description: "Discover Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar. Explore the lookbook and enquire about current pieces directly.",
  openGraph: {
    title: "Outfits by SARTÉ — The art of getting dressed",
    description: "A considered fashion boutique experience in Rajbagh, Srinagar.",
    type: "website",
    images: [{ url: "/images/teal-seated.png", alt: "A teal velvet ensemble from Outfits by SARTÉ" }],
  },
};

const localBusiness = {
  "@context": "https://schema.org",
  "@type": "ClothingStore",
  name: boutique.name,
  telephone: boutique.phoneLink,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Post Office Lane, near Cafe Morals, Ikhrajpora, Rajbagh",
    addressLocality: "Srinagar",
    addressRegion: "Jammu and Kashmir",
    postalCode: "190008",
    addressCountry: "IN",
  },
  aggregateRating: {
    "@type": "AggregateRating",
    ratingValue: "5.0",
    reviewCount: "1",
  },
  makesOffer: ["In-store shopping", "In-store pickup", "Delivery"].map((name) => ({
    "@type": "Offer",
    itemOffered: { "@type": "Service", name },
  })),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness) }} />
        <a className="skip-link" href="#main">Skip to content</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
        <MobileNav />
      </body>
    </html>
  );
}
