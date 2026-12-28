import type { Metadata } from "next";

export function pageMeta({ title, description, path, image, index = true }: { title: string; description: string; path: string; image?: string | null; index?: boolean }): Metadata {
  const images = [image || "/images/teal-seated.png"];
  return {
    title, description, alternates: { canonical: path }, robots: index ? undefined : { index: false, follow: true },
    openGraph: { title, description, url: path, siteName: "Outfits by SARTÉ", type: "website", locale: "en_IN", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
