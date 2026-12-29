import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { getContent } from "@/lib/content";
import { INDEX, sharePhoto } from "@/lib/seo";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const codes = await getContent().then((c) => c.settings.seo, () => undefined);
  return {
    robots: INDEX, verification: { google: codes?.google || undefined, other: codes?.bing ? { "msvalidate.01": codes.bing } : undefined }, formatDetection: { telephone: false },
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: { default: "Outfits by SARTÉ | Fashion boutique in Rajbagh, Srinagar", template: "%s | Outfits by SARTÉ" },
    description: "Discover Outfits by SARTÉ, a fashion boutique in Rajbagh, Srinagar. Explore the lookbook and enquire about current pieces directly.",
    openGraph: {
      title: "Outfits by SARTÉ — The art of getting dressed",
      description: "A considered fashion boutique experience in Rajbagh, Srinagar.",
      type: "website",
      images: [await sharePhoto()],
    },
  };
}
export const viewport: Viewport = { themeColor: "#f5f1e9" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The security policy carries a fresh nonce per request, so every page renders on request. Data stays cached.
  await connection();
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=DM+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
