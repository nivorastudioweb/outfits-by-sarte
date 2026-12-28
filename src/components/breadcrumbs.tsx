import Link from "next/link";
import { env } from "@/lib/env";
import { JsonLd } from "./json-ld";

export function Breadcrumbs({ trail }: { trail: { name: string; path: string }[] }) {
  const all = [{ name: "Home", path: "/" }, ...trail];
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap gap-x-2">{all.map((t, i) => <li key={t.path} className="flex gap-2">{i > 0 && <span aria-hidden>/</span>}{i < all.length - 1 ? <Link href={t.path} className="hover:underline">{t.name}</Link> : <span aria-current="page">{t.name}</span>}</li>)}</ol>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: all.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: env.siteUrl + t.path })) }} />
    </nav>
  );
}
