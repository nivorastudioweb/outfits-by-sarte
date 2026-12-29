import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { getPage } from "@/lib/content";
import { formatDay } from "@/lib/format";
import { Markdown } from "@/lib/markdown";
import { pageMeta } from "@/lib/seo";
const about: Record<string, string> = {
  privacy: "What Outfits by SARTÉ learns about you when you visit or order, why, who else sees it, and how to have it corrected or deleted.",
  terms: "The terms for ordering from Outfits by SARTÉ, a boutique in Srinagar: prices, payment, cancelling, your rights and how to complain.",
  shipping: "Where Outfits by SARTÉ delivers from Srinagar, what it costs, how long it takes and how to follow your order.",
  returns: "How to return or exchange a piece from Outfits by SARTÉ, what cannot be returned, and how refunds are paid.",
};
type Props = { params: Promise<{ slug: string }> };
const find = async (slug: string) => { const p = await getPage(slug); return p && slug !== "size-guide" ? p : notFound(); };
export async function generateMetadata({ params }: Props) {
  const p = await find((await params).slug);
  return pageMeta({ title: p.title, description: about[p.slug] ?? `${p.title} for Outfits by SARTÉ, a fashion boutique in Srinagar.`, path: `/policies/${p.slug}` });
}
export default async function Policy({ params }: Props) {
  const p = await find((await params).slug);
  return <div className="wrap pt-8"><Breadcrumbs trail={[{ name: p.title, path: `/policies/${p.slug}` }]} /><h1 className="mt-6 text-3xl">{p.title}</h1><p className="mt-3 text-sm text-muted">Last updated {formatDay(p.updated_at)}</p><div className="prose mt-10"><Markdown text={p.body} /></div></div>;
}
