import type { Metadata } from "next";
import { getContent } from "./content";
import { fixedPhotos, photoFor } from "./photos";

/** The picture shown when a link to the site is shared. A database problem must not take the page down with it. */
export const sharePhoto = () => getContent().then((c) => photoFor(c.settings.photos, "share"), () => fixedPhotos.share);

export async function pageMeta({ title, description, path, image, index = true }: { title: string; description: string; path: string; image?: string | null; index?: boolean }): Promise<Metadata> {
  const images = [image || (await sharePhoto()).url];
  return {
    title, description, alternates: { canonical: path }, robots: index ? undefined : { index: false, follow: true },
    openGraph: { title, description, url: path, siteName: "Outfits by SARTÉ", type: "website", locale: "en_IN", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
