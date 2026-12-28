import type { MetadataRoute } from "next";
import { editorialStories } from "@/lib/content";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  if (!base) return [];
  const routes = ["", "/collections", ...editorialStories.map(({ slug }) => `/collections/${slug}`), "/about", "/lookbook", "/reviews", "/contact"];
  return routes.map((route) => ({ url: `${base.replace(/\/$/, "")}${route}`, changeFrequency: "monthly", priority: route === "" ? 1 : 0.7 }));
}
